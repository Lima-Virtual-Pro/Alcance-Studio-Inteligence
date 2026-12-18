"""API do Alcance Studio Inteligence 5.4.3 para análise de sites e arquivos ZIP.
Não executa código recebido nem extrai arquivos para o sistema de arquivos.
"""
from __future__ import annotations
import io, ipaddress, json, re, socket, zipfile
from html import unescape
from urllib.parse import urlparse
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import httpx
from bs4 import BeautifulSoup

app = FastAPI(title="Alcance Studio Inteligence API", version="5.4.3")
app.add_middleware(CORSMiddleware, allow_origins=["https://lima-virtual-pro.github.io", "https://motoforce.github.io", "https://onsitelimavirtual.github.io"], allow_methods=["POST", "GET"], allow_headers=["*"])
MAX_ZIP = 50 * 1024 * 1024
MAX_SITE = 2 * 1024 * 1024
MAX_FILES = 250
MAX_TOTAL_UNCOMPRESSED = 100 * 1024 * 1024
TEXT_EXTS = {'.html','.htm','.txt','.md','.json','.js','.jsx','.ts','.tsx','.css','.xml','.yaml','.yml','.csv','.svg'}

class UnsafeTarget(Exception): pass

def public_url(raw: str) -> str:
    """Valida URL pública e bloqueia destinos locais/privados antes de cada conexão."""
    try:
        value = raw.strip()
        u = urlparse(value)
        if u.scheme not in ("http", "https") or not u.hostname or u.username or u.password:
            raise ValueError("URL inválida")
        host = u.hostname.rstrip(".").lower()
        if host in {"localhost", "localhost.localdomain"} or host.endswith((".local", ".internal")):
            raise ValueError("Host local")
        port = u.port or (443 if u.scheme == "https" else 80)
        if port not in (80, 443):
            raise ValueError("Porta não permitida")
        # Resolve todos os endereços e rejeita o host se qualquer resposta não for pública.
        infos = socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)
        if not infos:
            raise ValueError("DNS sem resultados")
        for info in infos:
            ip = ipaddress.ip_address(info[4][0].split("%", 1)[0])
            if not ip.is_global:
                raise ValueError("Destino não público")
        return value
    except Exception as exc:
        raise UnsafeTarget(
            "Endereço inválido ou destino não público. Use um site HTTP/HTTPS acessível publicamente."
        ) from exc


async def fetch_site(url: str) -> tuple[str, str]:
    """Busca HTML/texto, validando cada redirecionamento e limitando bytes recebidos."""
    from urllib.parse import urljoin

    current = public_url(url)
    headers = {
        "User-Agent": "AlcanceStudioInteligenceAnalyzer/5.4 (+public-site-analysis)",
        "Accept": "text/html, text/plain;q=0.9",
    }
    timeout = httpx.Timeout(12.0, connect=6.0)
    try:
        async with httpx.AsyncClient(
            timeout=timeout, follow_redirects=False, headers=headers, trust_env=False
        ) as client:
            for hop in range(6):
                # Revalida o destino em toda iteração, inclusive após redirecionamentos.
                current = public_url(current)
                async with client.stream("GET", current) as response:
                    if response.status_code in (301, 302, 303, 307, 308):
                        location = response.headers.get("location")
                        if not location:
                            raise HTTPException(422, "O site redirecionou sem informar o destino.")
                        if hop >= 5:
                            raise HTTPException(502, "O site excedeu o limite de 5 redirecionamentos.")
                        current = urljoin(current, location)
                        continue

                    if response.status_code in (401, 403, 406, 429):
                        raise HTTPException(
                            422,
                            f"O site recusou a leitura automatizada (HTTP {response.status_code}). "
                            "Tente enviar o ZIP do material público.",
                        )
                    if response.status_code >= 400:
                        raise HTTPException(
                            502, f"O site respondeu com HTTP {response.status_code}."
                        )

                    content_type = response.headers.get("content-type", "").lower()
                    if "html" not in content_type and "text" not in content_type:
                        raise HTTPException(
                            415, "O endereço não retornou uma página HTML ou texto analisável."
                        )
                    declared_size = response.headers.get("content-length")
                    if declared_size and declared_size.isdigit() and int(declared_size) > MAX_SITE:
                        raise HTTPException(413, "A página excede o limite de análise de 2 MB.")

                    chunks = bytearray()
                    async for chunk in response.aiter_bytes():
                        chunks.extend(chunk)
                        if len(chunks) > MAX_SITE:
                            raise HTTPException(413, "A página excede o limite de análise de 2 MB.")
                    encoding = response.encoding or "utf-8"
                    try:
                        page = bytes(chunks).decode(encoding, errors="replace")
                    except LookupError:
                        page = bytes(chunks).decode("utf-8", errors="replace")
                    return str(response.url), page

            raise HTTPException(502, "Não foi possível concluir os redirecionamentos do site.")
    except HTTPException:
        raise
    except UnsafeTarget as exc:
        raise HTTPException(422, str(exc)) from exc
    except httpx.TimeoutException as exc:
        raise HTTPException(
            504, "Tempo esgotado ao acessar o site. Tente novamente ou envie o ZIP."
        ) from exc
    except httpx.RequestError as exc:
        raise HTTPException(
            502, "Falha de conexão ou DNS ao acessar o site. Verifique a URL ou envie o ZIP."
        ) from exc
    except Exception as exc:
        raise HTTPException(
            502, "Falha inesperada durante a leitura do site. Envie o ZIP se o problema persistir."
        ) from exc

def clean_text(s: str) -> str:
    return re.sub(r'\s+',' ',unescape(s or '')).strip()

def extract_html(text: str, source: str) -> list[dict]:
    soup=BeautifulSoup(text,'html.parser')
    for x in soup(['script','style','noscript','svg']): x.decompose()
    out=[]
    title=clean_text(soup.title.get_text(' ',strip=True)) if soup.title else ''
    if title: out.append({'kind':'title','text':title,'source':source})
    for key in ('description','og:description','og:title','keywords'):
        tag=soup.find('meta',attrs={'name':key}) or soup.find('meta',attrs={'property':key})
        if tag and tag.get('content'): out.append({'kind':'meta','text':clean_text(tag['content']),'source':source})
    for tag in soup.find_all(['h1','h2','h3','p','li'])[:100]:
        t=clean_text(tag.get_text(' ',strip=True))
        if len(t)>=25: out.append({'kind':tag.name,'text':t[:700],'source':source})
    return out

def zip_extract(data: bytes) -> tuple[list[dict], list[str]]:
    if len(data)>MAX_ZIP: raise HTTPException(413,'ZIP excede o limite de 50 MB.')
    try: z=zipfile.ZipFile(io.BytesIO(data))
    except Exception: raise HTTPException(400,'Arquivo ZIP inválido ou corrompido.')
    infos=z.infolist()
    if len(infos)>MAX_FILES: raise HTTPException(413,f'O ZIP contém mais de {MAX_FILES} arquivos.')
    if sum(i.file_size for i in infos)>MAX_TOTAL_UNCOMPRESSED: raise HTTPException(413,'O conteúdo descompactado excede 100 MB.')
    entries=[]; names=[]
    for info in infos:
        name=info.filename.replace('\\','/')
        if info.is_dir() or name.startswith('/') or '..' in name.split('/') or info.flag_bits & 1: continue
        names.append(name)
        ext='.'+name.rsplit('.',1)[-1].lower() if '.' in name else ''
        if ext not in TEXT_EXTS or info.file_size>1_500_000: continue
        try:
            raw=z.read(info)
            txt=raw.decode('utf-8-sig',errors='replace')
            if ext in ('.html','.htm'): entries.extend(extract_html(txt, f'ZIP:{name}'))
            elif ext in ('.json',) and name.lower().endswith('package.json'):
                try:
                    pkg=json.loads(txt)
                    bits=[f"Projeto: {pkg.get('name')}" if pkg.get('name') else '',f"Descrição: {pkg.get('description')}" if pkg.get('description') else '', 'Dependências: '+', '.join(list((pkg.get('dependencies') or {}).keys())[:25]) if pkg.get('dependencies') else '']
                    for b in bits:
                        if b: entries.append({'kind':'manifest','text':b,'source':f'ZIP:{name}'})
                except Exception: pass
            else:
                lines=[clean_text(x) for x in txt.splitlines()]
                for line in lines[:120]:
                    if len(line)>=35 and not line.startswith(('import ','export ','function ','const ','let ','var ','//','/*','* ')):
                        entries.append({'kind':'file-text','text':line[:700],'source':f'ZIP:{name}'})
        except Exception: continue
    return entries,names

def analyze(entries: list[dict], url: str|None, filenames: list[str]) -> dict:
    """Extrai evidências e monta um diagnóstico estruturado sem inventar atributos."""
    seen=set(); evidence=[]
    for item in entries:
        text_value=clean_text(item.get('text',''))
        if not text_value: continue
        key=text_value.casefold()
        if key not in seen:
            seen.add(key)
            evidence.append({**item,'text':text_value})
    corpus=' '.join(e['text'] for e in evidence)
    lower=corpus.casefold()

    # Nome: prioriza títulos e cabeçalhos, evitando confundir descrição com nome.
    name=''
    for kind in ('title','h1','og:title'):
        for e in evidence:
            if e.get('kind')==kind and 2 < len(e['text']) < 120:
                name=e['text']; break
        if name: break
    if not name:
        for e in evidence:
            if e.get('kind')=='meta' and len(e['text'])<100:
                name=e['text']; break
    if not name and evidence: name=evidence[0]['text'][:90]

    type_rules=[
      ('software/aplicativo',r'\b(app|aplicativo|software|sistema|plataforma|dashboard|painel|saas)\b'),
      ('curso digital',r'\b(curso|aulas|módulo|modulo|aprenda|capacitação|treinamento)\b'),
      ('e-book/material digital',r'\b(e-book|ebook|livro digital|apostila|pdf)\b'),
      ('serviço profissional',r'\b(consultoria|mentoria|assessoria|serviço|servico)\b'),
      ('produto físico',r'\b(produto físico|produto fisico|frete|estoque|tamanho|material)\b')]
    scores=[(label,len(re.findall(pattern,lower,flags=re.I))) for label,pattern in type_rules]
    top_score=max((score for _,score in scores),default=0)
    product_type=max(scores,key=lambda x:x[1])[0] if top_score else 'não identificado'

    # Separa fatos observáveis de alegações comerciais e inferências.
    confirmed=[]
    for e in evidence:
        if e.get('kind') in ('title','meta','h1','h2','h3'):
            confirmed.append({'claim':e['text'],'evidence':e.get('source','fonte')+' · '+e.get('kind','texto'),
              'status':'encontrada na fonte','basis':'Trecho textual extraído; não representa validação independente.'})
    feature_terms=('oferece','permite','inclui','contém','possui','disponibiliza','funcionalidade','recurso','módulo','modulo','você pode','voce pode')
    for e in evidence:
        text_value=e['text']
        if any(term in text_value.casefold() for term in feature_terms) and len(text_value)<400:
            confirmed.append({'claim':text_value,'evidence':e.get('source','fonte'),
              'status':'declarada na fonte','basis':'A fonte descreve esta característica; não houve teste funcional independente.'})
    # Remove claims repetidas e limita a saída.
    unique_claims=set(); clean_confirmed=[]
    for fact in confirmed:
        k=fact['claim'].casefold()
        if k not in unique_claims:
            unique_claims.add(k); clean_confirmed.append(fact)
    confirmed=clean_confirmed[:30]

    patterns={
      'publico':r'\b(públic[oa]s?|para quem|empreendedores?|professores?|alunos?|empresas?|profissionais?|famílias?|familias?)\b',
      'preco':r'\b(preço|preco|r\$|parcelamento|grátis|gratis|gratuito|mensalidade|assinatura)\b',
      'beneficio':r'\b(benefício|beneficio|resultado|economize|aumente|reduza|aprenda|melhore|ganhe tempo)\b',
      'prova':r'\b(depoimento|avaliação|avaliacao|case|estudo de caso|certificado|comprovado|clientes)\b',
      'cta':r'\b(comprar|assinar|contratar|saiba mais|fale conosco|entre em contato|comece agora|inscreva-se)\b',
      'canal':r'\b(whatsapp|instagram|facebook|linkedin|youtube|tiktok|e-mail|email|telefone)\b'
    }
    signals={key:[e['text'][:260] for e in evidence if re.search(pattern,e['text'],flags=re.I)][:8] for key,pattern in patterns.items()}
    inferences=[]
    if product_type!='não identificado':
        inferences.append({'claim':f'O material apresenta sinais de {product_type}.',
          'basis':'Classificação por frequência de termos no conteúdo extraído.','confidence':'média' if top_score>=3 else 'baixa'})
    if signals['preco']:
        inferences.append({'claim':'Há referências a preço ou condições comerciais.',
          'basis':'Menções encontradas na fonte; não confirmam checkout ativo.','confidence':'média'})
    if signals['canal']:
        inferences.append({'claim':'A fonte apresenta canais de contato ou divulgação.',
          'basis':'Canais identificados textualmente.','confidence':'baixa'})

    pending=[]
    if not name: pending.append('Nome oficial do produto não identificado; informe o nome manualmente.')
    if not signals['publico']: pending.append('Público-alvo não identificado; confirme antes de direcionar campanhas.')
    if not signals['preco']: pending.append('Preço e condições comerciais não identificados; confirme antes de publicar ofertas.')
    if not signals['beneficio']: pending.append('Benefícios concretos não identificados; descreva resultados que possam ser comprovados.')
    if not signals['prova']: pending.append('Não foram encontradas provas, avaliações ou casos; não invente depoimentos.')
    if not signals['cta']: pending.append('Chamada para ação não identificada; defina o próximo passo desejado.')
    if len(evidence)<3: pending.append('Pouco conteúdo textual foi encontrado. Envie documentação complementar ou revise a URL.')
    
    readiness_items=['publico','preco','beneficio','prova','cta']
    readiness=sum(1 for key in readiness_items if signals[key])
    readiness_pct=round(readiness/len(readiness_items)*100)
    readiness_label='pronto para revisão de campanha' if readiness_pct>=80 else ('parcialmente preparado' if readiness_pct>=40 else 'precisa de informações')
    next_steps=[]
    for key,label in [('publico','Definir público prioritário'),('preco','Confirmar preço e condições'),('beneficio','Registrar benefícios verificáveis'),('prova','Adicionar evidências ou avaliações autorizadas'),('cta','Escolher uma chamada para ação')]:
        if not signals[key]: next_steps.append(label)
    content_angles=[]
    if signals['beneficio']: content_angles.append('Benefícios descritos na fonte')
    if signals['prova']: content_angles.append('Provas e confiança')
    if signals['publico']: content_angles.append('Necessidades do público identificado')
    if signals['cta']: content_angles.append('Próximo passo para o interessado')
    if not content_angles: content_angles=['Apresentação objetiva do produto, após confirmação manual dos fatos']

    return {
      'product_name':name or 'Produto não identificado',
      'product_type':product_type,
      'summary':(evidence[0]['text'] if evidence else 'Não foi possível extrair texto útil das fontes.')[:500],
      'confirmed':confirmed,'inferred':inferences,'pending':pending,
      'sources':{'site':url,'zip_files':filenames[:80]},
      'evidence_count':len(evidence),
      'intelligence':{
        'method':'Extração textual, classificação heurística, deduplicação e análise de sinais; sem modelo generativo externo.',
        'campaign_readiness':{'score':readiness_pct,'label':readiness_label,'signals_found':readiness,'signals_total':len(readiness_items)},
        'signals':signals,'recommended_next_steps':next_steps,'content_angles':content_angles,
        'confidence_note':'As evidências indicam o que foi encontrado na fonte. Inferências e prontidão são sugestões para revisão humana, não validações de mercado.'
      },
      'method':'Análise estruturada de evidências e sinais textuais; sem modelo generativo externo nesta API.'
    }

@app.get('/health')
def health(): return {'status':'ok','service':'Alcance Studio Inteligence API','version':'5.4.3','analysis':'evidence-based'}

@app.post('/api/analyze')
async def analyze_product(site_url: str|None=Form(default=None), file: UploadFile|None=File(default=None)):
    if not site_url and not file: raise HTTPException(400,'Informe um endereço de site, envie um ZIP ou forneça ambos.')
    entries=[]; filenames=[]; final_url=None
    if site_url:
        final_url, page=await fetch_site(site_url)
        entries.extend(extract_html(page,final_url))
    if file:
        if not file.filename or not file.filename.lower().endswith('.zip'): raise HTTPException(415,'Envie um arquivo .zip.')
        data=await file.read(MAX_ZIP+1)
        zip_entries,filenames=zip_extract(data); entries.extend(zip_entries)
    return analyze(entries,final_url,filenames)

# DivulgaCerto 2.2 — métricas verificáveis (SQLite persistente no disco do serviço)
import os, sqlite3, time
from fastapi import Header
from fastapi.responses import RedirectResponse
from pydantic import BaseModel

ANALYTICS_DB = os.getenv('ANALYTICS_DB', '/var/data/alcance_studio_analytics.sqlite3')

def _db():
    os.makedirs(os.path.dirname(ANALYTICS_DB) or '.', exist_ok=True)
    con = sqlite3.connect(ANALYTICS_DB)
    con.execute('''CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT, campaign_id TEXT NOT NULL,
      event_type TEXT NOT NULL, event_key TEXT UNIQUE, amount REAL DEFAULT 0,
      currency TEXT DEFAULT 'BRL', channel TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP)''')
    con.commit()
    return con

@app.get('/track/{campaign_id}')
def track_click(campaign_id: str, url: str, channel: str = 'link'):
    from urllib.parse import urlparse
    parsed = urlparse(url)
    if parsed.scheme not in ('http', 'https') or not parsed.hostname or parsed.username or parsed.password:
        raise HTTPException(status_code=400, detail='Destino inválido')
    con = _db()
    con.execute('INSERT INTO events(campaign_id,event_type,channel) VALUES(?,?,?)', (campaign_id, 'click', channel[:40]))
    con.commit(); con.close()
    return RedirectResponse(url=url, status_code=302)

class ConversionEvent(BaseModel):
    campaign_id: str
    order_id: str
    amount: float
    currency: str = 'BRL'
    event: str = 'purchase'

@app.post('/webhooks/conversion')
def conversion_webhook(payload: ConversionEvent, x_webhook_secret: str | None = Header(default=None)):
    secret = os.getenv('ALCANCE_STUDIO_WEBHOOK_SECRET') or os.getenv('DIVULGACERTO_WEBHOOK_SECRET', '')
    if not secret or not x_webhook_secret or not __import__('hmac').compare_digest(secret, x_webhook_secret):
        raise HTTPException(status_code=401, detail='Webhook não autorizado')
    if payload.amount < 0 or len(payload.order_id) > 180:
        raise HTTPException(status_code=400, detail='Dados de conversão inválidos')
    con = _db()
    try:
        con.execute('INSERT INTO events(campaign_id,event_type,event_key,amount,currency) VALUES(?,?,?,?,?)',
                    (payload.campaign_id, 'conversion', payload.order_id, payload.amount, payload.currency[:8]))
        con.commit()
    except sqlite3.IntegrityError:
        pass  # evento idempotente: o mesmo pedido não conta duas vezes
    con.close()
    return {'ok': True, 'message': 'Conversão registrada (ou já processada).'}

@app.get('/metrics/{campaign_id}')
def campaign_metrics(campaign_id: str):
    con = _db()
    row = con.execute("SELECT SUM(CASE WHEN event_type='click' THEN 1 ELSE 0 END), SUM(CASE WHEN event_type='conversion' THEN 1 ELSE 0 END), COALESCE(SUM(CASE WHEN event_type='conversion' THEN amount ELSE 0 END),0) FROM events WHERE campaign_id=?", (campaign_id,)).fetchone()
    con.close()
    return {'campaign_id': campaign_id, 'clicks': row[0] or 0, 'conversions': row[1] or 0, 'revenue': round(row[2] or 0, 2), 'source': 'server_events'}
