"""Manual PDF reproduzível do PetShop ArtiSys. Executar com ReportLab."""
from pathlib import Path
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, PageBreak
from xml.sax.saxutils import escape

OUT = Path("artifacts/Manual-PetShop-ArtiSys.pdf")
OUT.parent.mkdir(parents=True, exist_ok=True)
styles = getSampleStyleSheet()
styles.add(ParagraphStyle(name="TitleBrand", fontName="Helvetica-Bold", fontSize=27, leading=32, textColor=colors.HexColor("#081A35"), spaceAfter=16))
styles.add(ParagraphStyle(name="SectionBrand", fontName="Helvetica-Bold", fontSize=15, leading=19, textColor=colors.HexColor("#173E60"), spaceBefore=14, spaceAfter=8, keepWithNext=True))
styles.add(ParagraphStyle(name="BodyBrand", fontName="Helvetica", fontSize=10.5, leading=15.5, alignment=TA_LEFT, textColor=colors.HexColor("#25374A"), spaceAfter=8))
styles.add(ParagraphStyle(name="EyebrowBrand", fontName="Helvetica-Bold", fontSize=10, leading=14, textColor=colors.HexColor("#147B83"), spaceAfter=10))
story = []

def title(text):
    story.append(Paragraph(escape(text), styles["TitleBrand"]))

def section(text, *paragraphs):
    story.append(Paragraph(escape(text), styles["SectionBrand"]))
    for paragraph in paragraphs:
        story.append(Paragraph(escape(paragraph), styles["BodyBrand"]))

def page(canvas, doc):
    w, h = doc.pagesize
    canvas.setFillColor(colors.HexColor("#081A35"))
    canvas.rect(0, h - 8*mm, w, 8*mm, fill=1, stroke=0)
    canvas.setFont("Helvetica", 9)
    canvas.setFillColor(colors.HexColor("#486077"))
    canvas.drawString(18*mm, 12*mm, "ArtiSys | PetShop | Manual comercial")
    canvas.drawRightString(w-18*mm, 12*mm, str(doc.page))

story.append(Paragraph("GUIA DE INSTALAÇÃO E OPERAÇÃO", styles["EyebrowBrand"]))
title("PetShop ArtiSys")
section("1. Instale e ative",
    "No computador principal com Windows 10 ou 11 de 64 bits, baixe o instalador comercial pelo link recebido na compra e execute-o. Use somente arquivos oficiais da ArtiSys. O Windows pode exibir aviso por falta de assinatura de código; confira a origem antes de prosseguir.",
    "Abra o PetShop ArtiSys Comercial. Informe o e-mail utilizado na compra e o código de seis dígitos recebido por e-mail. É necessário ter internet nesta etapa. O código vale por 48 horas e é de uso único. A validade da licença é independente da validade do código.",
    "Após a ativação, a licença é verificada localmente. Não compartilhe o código. Em caso de reinstalação ou troca de computador, solicite reativação ao suporte antes de excluir arquivos.")
section("2. Primeiro acesso",
    "Cadastre o nome da loja e crie o administrador local. Use senha forte e contas individuais para sua equipe. Não compartilhe a senha administrativa.",
    "Cadastre serviços por porte, profissionais, tutores e pets. Registre alergias e temperamento. Configure as permissões da equipe e, se desejar, as escalas em Visão geral.")
section("3. Agenda e banho e tosa",
    "Selecione Dia, Semana ou Mês. Clique em um horário ou em + para agendar. Escolha pet, serviço, profissional e horário. Consulte os detalhes pelo próprio calendário.",
    "Registre a chegada, checklist, fotos e assinatura quando autorizadas. Siga os estados do atendimento até Pronto e Entregue. Confirme pagamento, pacote ou fiado, ou inclua o atendimento pronto em uma venda no PDV.")
story.append(PageBreak())
title("Operação do balcão")
section("4. Estoque, compras e caixa",
    "Cadastre produtos com unidade ou kg, código, preço e estoque mínimo. Registre entradas e compras por lote; o custo é o valor total do lote. A saída prioriza lotes válidos com vencimento mais próximo.",
    "Abra o caixa informando o fundo de troco. Busque produtos por nome ou código, informe quantidade e pagamento recebido. O leitor HID pode inserir código e Enter. Atalhos: F2 busca, F3 quantidade, F6 valor e F8 foco na finalização.",
    "Conferir pagamentos e troco é responsabilidade do operador. O comprovante é não fiscal; emissão de NF-e/NFC-e e integração automática com adquirentes não estão incluídas.")
section("5. Financeiro e devoluções",
    "Registre sangria, suprimento, despesas, contas e fechamento com valor contado. Fiado exige tutor identificado. Baixe a conta de forma parcial ou integral somente quando receber.",
    "No comprovante, a devolução por item registra o retorno ao lote e os valores devolvidos. O saldo em aberto é abatido antes de devolver dinheiro. Se houve pagamento, informe a forma efetivamente devolvida. Estornos não acionam bancos ou adquirentes.",
    "Na ficha do pet, o administrador pode cancelar sessões de pacotes não utilizadas. O valor é proporcional ao preço pago. Atendimentos realizados, insumos e comissões permanecem no histórico.")
section("6. Gestão",
    "Consulte o fluxo financeiro, agendamentos, margens e alertas de estoque em Visão geral. Configure comissões, insumos e escalas. A comissão é registrada na entrega; configure os insumos com estoque suficiente.",
    "O CRM auxilia retornos e fidelidade. Envie mensagens pelo WhatsApp apenas com consentimento. Táxi dog organiza os horários de busca e entrega, sem cálculo automático de rota.")
story.append(PageBreak())
title("Dados e suporte")
section("7. Planilhas e relatórios",
    "Em Visão geral > Exportações, baixe o modelo CSV ou XLSX. Importe tutores antes dos pets. A planilha XLSX deve ter até mil registros na primeira folha, sem fórmulas. Confira a prévia e corrija os erros antes de confirmar.",
    "Em Indicadores, selecione o período e baixe os PDFs de agenda, financeiro, estoque, comissões ou vendas. Estoque representa a posição atual. A ordem de serviço tem PDF próprio; fotos e assinaturas originais ficam no sistema.")
section("8. Backup e acesso na rede local",
    "Os dados ficam no computador principal. Faça cópias regulares em outro local seguro. Teste a recuperação. Para restaurar uma cópia da mesma instalação, use a opção de backup no sistema e reinicie; login e pareamento poderão ser necessários novamente.",
    "O acesso móvel depende da rede local, do computador principal ligado, do HTTPS configurado e do pareamento autorizado. A instalação de um certificado confiável nos dispositivos é necessária. Não exponha a porta do sistema à internet. Não é preciso comprar outra licença para o celular pareado.")
section("9. Atualizações e ajuda",
    "Antes de atualizar ou reinstalar, faça backup e preserve a pasta de dados. Baixe a edição Comercial oficial pelo link original da compra. Nesta primeira versão comercial, a atualização é manual.",
    "Se o código expirou, solicite outro à ArtiSys. Se tiver dificuldade com a instalação, informe o sistema operacional, a versão e a mensagem exibida. Não envie senhas, códigos ou dados pessoais de clientes.",
    "Suporte: contato@artisys.dev. Responda ao e-mail de boas-vindas para falar com a equipe.")
SimpleDocTemplate(str(OUT), pagesize=(210*mm,297*mm), rightMargin=18*mm,leftMargin=18*mm,topMargin=19*mm,bottomMargin=21*mm,title="Manual PetShop ArtiSys Comercial",author="ArtiSys").build(story,onFirstPage=page,onLaterPages=page)
print(OUT)
