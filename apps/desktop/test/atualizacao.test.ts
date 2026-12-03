import { expect, it, vi } from 'vitest';
import { selecionarRelease, executarAtualizacao } from '../src/electron/atualizacao.ts';

const release = (tag_name: string, nome: string, prerelease = false) => ({
  tag_name,
  prerelease,
  draft: false,
  assets: [{ name: 'latest.yml' }, { name: nome }]
});

it('separa os canais e escolhe a versão comercial mais nova com metadados', () => {
  const comercial = 'PetShop-ArtiSys-Comercial-Setup-x64.exe';
  const releases = [
    release('v9.0.0', 'PetShop-ArtiSys-9.0.0-Setup-x64.exe'),
    release('petshop-comercial-v0.2.0', comercial),
    release('petshop-comercial-v0.10.0', comercial),
    release('petshop-comercial-v1.0.0', comercial, true),
    { ...release('petshop-comercial-v2.0.0', comercial), assets: [] }
  ];
  expect(selecionarRelease(releases, true, '0.1.0')).toBe('petshop-comercial-v0.10.0');
  expect(selecionarRelease(releases, false, '0.1.0')).toBe('v9.0.0');
  expect(selecionarRelease(releases, true, '0.10.0')).toBeNull();
});

function fluxo(autorizar = true) {
  return {
    autorizar: vi.fn(async () => autorizar),
    baixar: vi.fn(async () => {}),
    backup: vi.fn(() => {}),
    instalar: vi.fn(() => {})
  };
}

it('não baixa nem instala se o usuário recusar', async () => {
  const f = fluxo(false);
  await executarAtualizacao(f);
  expect(f.baixar).not.toHaveBeenCalled();
  expect(f.backup).not.toHaveBeenCalled();
  expect(f.instalar).not.toHaveBeenCalled();
});

it('baixa, cria backup e instala apenas nessa ordem após consentimento', async () => {
  const eventos: string[] = [];
  await executarAtualizacao({
    autorizar: async () => true,
    baixar: async () => {
      eventos.push('download');
    },
    backup: () => {
      eventos.push('backup');
    },
    instalar: () => {
      eventos.push('instalação');
    }
  });
  expect(eventos).toEqual(['download', 'backup', 'instalação']);
});

it('não instala quando o backup falha', async () => {
  const f = fluxo();
  f.backup.mockImplementation(() => {
    throw new Error('backup');
  });
  await expect(executarAtualizacao(f)).rejects.toThrow('backup');
  expect(f.instalar).not.toHaveBeenCalled();
});

it('não instala quando o download falha', async () => {
  const f = fluxo();
  f.baixar.mockRejectedValue(new Error('download'));
  await expect(executarAtualizacao(f)).rejects.toThrow('download');
  expect(f.backup).not.toHaveBeenCalled();
  expect(f.instalar).not.toHaveBeenCalled();
});
