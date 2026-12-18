# Alcance Studio Inteligence 5.4.3

Plataforma independente para análise de produtos e materiais, preparação de campanhas, organização editorial e acompanhamento de resultados informados pelo usuário.

## Estrutura

- `index.html`: aplicação principal.
- `modules/inteligencia/`: módulo de inteligência e campanhas multicanal.
- `backend/marketing-intelligence/api/`: API Python/FastAPI para análise de URL e ZIP, tracking e métricas.
- `render.yaml`: Blueprint do serviço de inteligência no Render.
- `termos-de-uso.html` e `politica-de-privacidade.html`: documentos legais (minutas sujeitas a revisão).

## API no Render

O Blueprint usa como diretório raiz `backend/marketing-intelligence/api`, instala `requirements-analyzer.txt`, inicia `uvicorn analyzer_service:app` e verifica `/health`.

Endpoints principais:
- `GET /health`: saúde e versão da API.
- `POST /api/analyze`: análise de site público, ZIP ou ambos.
- `GET /track/{campaign_id}?url=...&channel=...`: registra clique e redireciona.
- `GET /metrics/{campaign_id}`: agrega eventos registrados.
- `POST /webhooks/conversion`: recebe conversões com cabeçalho `X-Webhook-Secret`.

A análise V5.4.3 combina extração de texto, classificação, sinais comerciais, evidências, inferências e pendências. Não utiliza um modelo generativo externo nesta API e não deve ser apresentada como validação independente do produto. O usuário deve revisar os resultados.

## Configuração

- O frontend usa a URL pública da API em `modules/inteligencia/config.js`.
- A origem GitHub Pages `https://lima-virtual-pro.github.io` está incluída na política CORS da API.
- Configure `ALCANCE_STUDIO_WEBHOOK_SECRET` somente em Environment do serviço Render e no sistema remetente do webhook. O nome legado `DIVULGACERTO_WEBHOOK_SECRET` continua aceito temporariamente para compatibilidade. Nunca coloque esse segredo no HTML, GitHub ou Supabase como chave pública.
- A função de tracking usa SQLite no disco do serviço. Em plano sem disco persistente, os eventos podem ser perdidos em reinicializações. Para métricas comerciais duráveis, migrar eventos para banco persistente antes da homologação.

## Supabase

Os projetos e funções existentes são preservados para evitar quebrar URLs de integração, tokens e dados. A alteração de nome do produto não exige renomear projetos, tabelas ou Edge Functions. Adicione a nova URL de GitHub Pages à lista de Redirect URLs do projeto Supabase usado para autenticação.

## Publicação

URL pretendida: https://lima-virtual-pro.github.io/Alcance-Studio-Inteligence/

A publicação do site depende da configuração GitHub Pages do repositório. A sincronização do Blueprint e a configuração de variáveis no Render precisam ser confirmadas no painel Render.
