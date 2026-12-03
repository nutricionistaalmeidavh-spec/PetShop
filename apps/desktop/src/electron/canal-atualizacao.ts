type Release = { tag_name?: unknown; draft?: unknown; prerelease?: unknown; assets?: unknown };
const versao = (s: string) => (/^\d+\.\d+\.\d+$/.test(s) ? s.split('.').map(Number) : null);
function comparar(a: string, b: string) {
  const x = versao(a),
    y = versao(b);
  if (!x || !y) return 0;
  for (let i = 0; i < 3; i++) {
    const dif = (x[i] ?? 0) - (y[i] ?? 0);
    if (dif) return dif;
  }
  return 0;
}
const prefixo = 'petshop-comercial-v';
export function selecionarReleaseComercial(releases: unknown, atual: string) {
  if (!versao(atual) || !Array.isArray(releases)) return null;
  const validas = (releases as Release[])
    .filter((r) => {
      if (
        !r ||
        r.draft !== false ||
        r.prerelease !== false ||
        typeof r.tag_name !== 'string' ||
        !r.tag_name.startsWith(prefixo)
      )
        return false;
      const v = r.tag_name.slice(prefixo.length);
      if (!versao(v) || comparar(v, atual) <= 0 || !Array.isArray(r.assets)) return false;
      const nomes = new Set(
        r.assets.map((a: unknown) => (a && typeof a === 'object' && 'name' in a ? a.name : null))
      );
      return nomes.has('latest.yml') && nomes.has('PetShop-ArtiSys-Comercial-Setup-x64.exe');
    })
    .map((r) => String(r.tag_name))
    .sort((a, b) => comparar(b.slice(prefixo.length), a.slice(prefixo.length)));
  return validas[0] ?? null;
}
export function urlCanalComercial(tag: string) {
  if (!tag.startsWith(prefixo) || !versao(tag.slice(prefixo.length))) throw Error('Tag comercial inválida.');
  return 'https://github.com/nutricionistaalmeidavh-spec/PetShop/releases/download/' + tag + '/';
}
export async function descobrirCanalComercial(atual: string) {
  const resposta = await fetch(
    'https://api.github.com/repos/nutricionistaalmeidavh-spec/PetShop/releases?per_page=100',
    {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'PetShop-ArtiSys' },
      signal: AbortSignal.timeout(8000)
    }
  );
  if (!resposta.ok) throw Error('Consulta de versões comerciais indisponível.');
  const tag = selecionarReleaseComercial(await resposta.json(), atual);
  return tag ? urlCanalComercial(tag) : null;
}
