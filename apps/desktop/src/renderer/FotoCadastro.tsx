import { useState } from 'react';
import { api } from './api.ts';
import { Campo, Erro, useEnvio } from './ui.tsx';
import { comprimir } from './pages/Anexos.tsx';

export function FotoCadastro({
  tipo,
  id,
  temFoto,
  aoSalvar
}: {
  tipo: 'pet' | 'produto';
  id: string | number;
  temFoto: boolean;
  aoSalvar: () => void;
}) {
  const [foto, setFoto] = useState<string | null>(null);
  const [erro, setErro] = useState<unknown>(null);
  const envio = useEnvio((commandId, base64: string | null) =>
    api('POST', '/api/fotos/' + tipo + '/' + id, { commandId, base64 })
  );
  async function salvar(base64: string | null) {
    if (await envio.enviar(base64)) {
      setFoto(null);
      aoSalvar();
    }
  }
  return (
    <div className="foto-cadastro">
      <Campo rotulo={tipo === 'pet' ? 'Foto do pet' : 'Foto do produto'}>
        <input
          type="file"
          accept="image/*"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            try {
              setFoto(await comprimir(file));
              setErro(null);
            } catch (err) {
              setErro(err);
            }
            e.target.value = '';
          }}
        />
      </Campo>
      {foto && (
        <img
          className="foto-previa"
          alt="Prévia da foto do cadastro"
          src={'data:image/jpeg;base64,' + foto}
        />
      )}
      <div className="acoes">
        {foto && (
          <button
            type="button"
            className="secundario"
            disabled={envio.enviando}
            onClick={() => void salvar(foto)}
          >
            Salvar foto do cadastro
          </button>
        )}
        {temFoto && (
          <button type="button" className="link" disabled={envio.enviando} onClick={() => void salvar(null)}>
            Remover foto do cadastro
          </button>
        )}
      </div>
      <Erro erro={erro} />
      <Erro erro={envio.erro} />
    </div>
  );
}
