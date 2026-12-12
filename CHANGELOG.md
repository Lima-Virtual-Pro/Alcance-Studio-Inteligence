## 5.3.0 — Biblioteca editorial segmentada e inteligência local ampliada

- Biblioteca local extraída para `alcance-editorial-library.js`, separada da interface para facilitar manutenção e testes.
- Classificação contextual por seis segmentos: comércio, serviços, educação, tecnologia, saúde institucional e negócios.
- Cada segmento fornece orientação editorial, sequência de desenvolvimento e chamada à ação apropriada.
- Três abordagens mantidas: informativa, educativa e conversa.
- Conteúdo factual continua limitado ao briefing fornecido; preços, datas, resultados, condições e características não são inventados.
- Saúde institucional adota linguagem preventiva e responsável, sem diagnóstico ou tratamento individual.
- Testes de regressão ampliados para classificação dos segmentos e salvaguardas factuais.

**Limites:** a biblioteca é determinística e baseada em regras e termos; não é um LLM, não faz busca semântica nem valida fatos externos. A integração com modelo generativo permanece uma etapa separada, opcional e dependente de backend seguro. A execução do CI e testes no navegador precisam ser confirmados.

# Histórico de versões

## 5.2.2 — Fluxo simples e biblioteca editorial local aprimorada

- O fluxo principal de criação exige somente o assunto. A personalização foi agrupada em uma seção opcional.
- Ação principal simplificada para criar conteúdo profissional.
- Biblioteca local classifica o assunto em guia/tutorial, evento, oferta, comparativo ou tema geral.
- Cada categoria utiliza estruturas próprias e orientações adequadas ao contexto.
- As três versões geradas têm finalidades diferentes: informativa, educativa e conversa.
- Público, tom, objetivo, fatos comprovados, campanha, formato, hashtags e descrição da imagem continuam disponíveis na personalização.
- Quando não há fatos fornecidos, a biblioteca evita inventar preços, datas, benefícios, condições e resultados.
- Módulo de inteligência e API identificados como 5.2.2.
- Suíte de QA estático atualizada para a versão.

**Limites:** a inteligência de geração é local, baseada em regras e biblioteca editorial. Não é um modelo generativo neural nem uma análise semântica avançada. As classificações são heurísticas; as verificações não comprovam fatos nem substituem revisão humana. A execução final da suíte e testes funcionais/deploy precisam ser confirmados.

## 5.2.1 — Qualidade editorial e geração contextual

- Reestruturadas as três abordagens de legenda: informativa, educativa e convite à ação, com diferenças de organização e finalidade.
- Contexto de público e objetivo incorporado aos textos.
- Fatos fornecidos pelo usuário destacados como base da mensagem; quando ausentes, a geração usa linguagem neutra e explicita a falta de dados.
- Chamadas para ação ajustadas ao objetivo selecionado.
- Revisão editorial ampliada de seis para oito verificações: assunto, limite, coerência temática, alegações absolutas, hashtags, chamada para ação, texto alternativo e duplicação literal.
- A revisão apresenta quantidade de itens aprovados e orienta a correção das pendências.
- Texto alternativo permanece dependente da descrição da imagem real informada pelo usuário. Não há análise visual automática de imagem nesta versão.
- Suíte de QA estático adicionada com GitHub Actions para validar sintaxe dos scripts inline e presença dos recursos essenciais.
- API identifica a versão 5.2.1 no endpoint de saúde.

**Limites conhecidos:** a geração editorial desta etapa usa modelos e regras locais, não um modelo generativo externo. As verificações são heurísticas e não comprovam fatos, direitos autorais, conformidade legal, desempenho comercial ou adequação integral a políticas de plataformas. A revisão humana permanece obrigatória.
