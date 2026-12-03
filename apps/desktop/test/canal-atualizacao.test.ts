import { describe, it, expect } from 'vitest';
import { selecionarReleaseComercial, urlCanalComercial } from '../src/electron/canal-atualizacao.ts';
const release = (tag_name: string, ok = true) => ({
  tag_name,
  draft: false,
  prerelease: false,
  assets: ok ? [{ name: 'latest.yml' }, { name: 'PetShop-ArtiSys-Comercial-Setup-x64.exe' }] : []
});
describe('canal comercial isolado', () => {
  it('seleciona maior versão estável comercial, ignora core, downgrade, preview e releases antigas sem manifesto', () => {
    expect(
      selecionarReleaseComercial(
        [
          release('v99.0.0'),
          release('petshop-comercial-v0.2.1'),
          release('petshop-comercial-v0.3.0', false),
          release('petshop-comercial-v0.2.9'),
          release('petshop-comercial-v0.2.10'),
          { ...release('petshop-comercial-v9.0.0'), prerelease: true }
        ],
        '0.2.1'
      )
    ).toBe('petshop-comercial-v0.2.10');
    expect(
      selecionarReleaseComercial([release('v99.0.0'), release('petshop-comercial-v0.1.0')], '0.2.1')
    ).toBeNull();
    expect(() => urlCanalComercial('v99.0.0')).toThrow();
    expect(urlCanalComercial('petshop-comercial-v0.2.10')).toContain('/petshop-comercial-v0.2.10/');
  });
});
