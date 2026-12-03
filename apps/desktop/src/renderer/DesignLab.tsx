import { PetAvatar, PetCard, ChipServico, SeloAlerta, Kpi, BarraEtapas, Lembrete } from './ui.tsx';

export default function DesignLab() {
  return (
    <main className="ds-lab">
      <p className="meta">Referência de desenvolvimento · dados ilustrativos</p>
      <h1>Balcão acolhedor</h1>
      <p>Biblioteca de componentes PetShop ArtiSys</p>
      <div className="ds-lab-grid">
        <Kpi rotulo="Agendados" valor={12} status="agendado" />
        <Kpi rotulo="Em banho" valor={4} status="em_banho" />
        <Kpi rotulo="Prontos" valor={3} status="pronto" />
      </div>
      <h2>Pets e atendimento</h2>
      <div className="ds-lab-grid">
        <PetCard>
          <div className="linha-titulo">
            <PetAvatar nome="Thor" especie="cao" />
            <h3>Thor</h3>
          </div>
          <p>Golden Retriever · Grande</p>
          <ChipServico categorias="banho_tosa">Banho e tosa</ChipServico>
          <p className="meta">Tutor: Ana · …4521</p>
          <SeloAlerta>Alergia a perfume</SeloAlerta>
          <BarraEtapas categorias="banho_tosa" status="em_banho" />
          <span className="pill pill-em_banho">Em banho</span>
        </PetCard>
        <PetCard>
          <div className="linha-titulo">
            <PetAvatar nome="Luna" especie="gato" />
            <h3>Luna</h3>
          </div>
          <p>Persa · Pequeno</p>
          <ChipServico categorias="hidratacao">Hidratação</ChipServico>
          <p className="meta">Tutor: Carla · …1032</p>
          <BarraEtapas categorias="hidratacao" status="pronto" />
          <span className="pill pill-pronto">Pronto</span>
        </PetCard>
      </div>
      <h2>Serviços</h2>
      <div className="acoes">
        <ChipServico categorias="banho">Banho</ChipServico>
        <ChipServico categorias="tosa">Tosa higiênica</ChipServico>
        <ChipServico categorias="banho_tosa">Banho e tosa</ChipServico>
        <ChipServico categorias="hidratacao">Hidratação</ChipServico>
        <ChipServico categorias="outro">Outros</ChipServico>
      </div>
      <h2>Lembretes</h2>
      <div className="ds-lab-grid">
        <Lembrete titulo="Retorno sugerido">
          Exemplo visual de lembrete; nenhuma informação de cliente real.
        </Lembrete>
      </div>
    </main>
  );
}
