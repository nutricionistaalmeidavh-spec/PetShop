import { selecionarReleaseComercial } from './canal-atualizacao.ts';

type Release = {
  tag_name: string;
  draft: boolean;
  prerelease: boolean;
  assets: { name: string }[];
};

const partes = (v: string) => v.split('.').map(Number);
function comparar(a: string, b: string) {
  const x = partes(a),
    y = partes(b);
  return (x[0] ?? 0) - (y[0] ?? 0) || (x[1] ?? 0) - (y[1] ?? 0) || (x[2] ?? 0) - (y[2] ?? 0);
}

export function selecionarRelease(releases: unknown, comercial: boolean, atual: string): string | null {
  if (comercial) return selecionarReleaseComercial(releases, atual);
  if (!/^\d+\.\d+\.\d+$/.test(atual) || !Array.isArray(releases)) return null;
  const padrao = /^(?:petshop-)?v(\d+\.\d+\.\d+)$/;
  return (
    (releases as Release[])
      .flatMap((r) => {
        if (
          !r ||
          typeof r.tag_name !== 'string' ||
          r.draft !== false ||
          r.prerelease !== false ||
          !Array.isArray(r.assets)
        )
          return [];
        const versao = padrao.exec(r.tag_name)?.[1];
        if (!versao || r.draft || r.prerelease || comparar(versao, atual) <= 0) return [];
        const exe = 'PetShop-ArtiSys-' + versao + '-Setup-x64.exe';
        if (!r.assets.some((a) => a?.name === exe) || !r.assets.some((a) => a?.name === 'latest.yml'))
          return [];
        return [{ tag: r.tag_name, versao }];
      })
      .sort((a, b) => comparar(b.versao, a.versao))[0]?.tag ?? null
  );
}

export async function executarAtualizacao(f: {
  autorizar: () => Promise<boolean>;
  baixar: () => Promise<unknown>;
  backup: () => unknown;
  instalar: () => void;
}) {
  if (!(await f.autorizar())) return;
  await f.baixar();
  f.backup();
  f.instalar();
}
