/* Alcance Studio 5.4.0 — Workspace comercial local
 * Gestão leve de clientes, campanhas, aprovações e métricas informadas.
 * Os dados ficam no navegador deste dispositivo; não substitui sincronização cloud.
 */
(function(){
'use strict';
const KEY='alcance-studio-commercial-v1';
const $=(id)=>document.getElementById(id);
const esc=(v)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today=()=>new Date().toISOString().slice(0,10);\nconst uid=()=>((globalThis.crypto&&typeof crypto.randomUUID==='function')?crypto.randomUUID():'cw-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10));
const fresh=()=>({clients:[],campaigns:[]});
let data=fresh();
try{const raw=JSON.parse(localStorage.getItem(KEY)||'null');if(raw&&Array.isArray(raw.clients)&&Array.isArray(raw.campaigns))data={clients:raw.clients.slice(0,500),campaigns:raw.campaigns.slice(0,1000)};}catch(_){}
function save(){try{localStorage.setItem(KEY,JSON.stringify(data));status('Alterações salvas neste navegador.');}catch(_){status('Não foi possível salvar. Exporte os dados ou libere espaço no navegador.');}}
function status(msg){const el=$('commercial-status');if(el)el.textContent=msg;}
function clientName(id){return data.clients.find(c=>c.id===id)?.name||'Cliente não vinculado';}
function mount(){
 const nav=document.querySelector('.nav-list');
 const footer=document.querySelector('.legal-footer');
 if(!nav||!footer||$('view-commercial'))return;
 const section=document.createElement('section');
 section.className='view';section.id='view-commercial';section.setAttribute('aria-labelledby','commercial-title');
 section.innerHTML=`
 <div class="page-header"><div><div class="eyebrow">Alcance Studio 5.4.0</div><h1 class="page-title" id="commercial-title">Workspace comercial</h1><p class="description">Organize clientes, campanhas, aprovações e resultados em um fluxo simples. Os registros desta área são locais neste navegador.</p></div><span class="chip">Gestão operacional</span></div>
 <div class="stat-grid">
  <div class="card stat"><div class="stat-label">Clientes <span class="stat-icon">♙</span></div><div class="stat-value" id="cw-client-count">0</div><div class="stat-note">Perfis cadastrados</div></div>
  <div class="card stat"><div class="stat-label">Campanhas <span class="stat-icon">▤</span></div><div class="stat-value" id="cw-campaign-count">0</div><div class="stat-note">Registros totais</div></div>
  <div class="card stat"><div class="stat-label">Em aprovação <span class="stat-icon">✓</span></div><div class="stat-value" id="cw-review-count">0</div><div class="stat-note">Aguardando decisão</div></div>
  <div class="card stat"><div class="stat-label">Concluídas <span class="stat-icon">↗</span></div><div class="stat-value" id="cw-done-count">0</div><div class="stat-note">Marcadas como concluídas</div></div>
 </div>
 <div class="two-col" style="align-items:start">
  <div class="card">
   <div class="split-head"><h2 class="card-title">Cadastrar cliente</h2><span class="chip neutral">CRM leve</span></div>
   <form id="cw-client-form">
    <div class="field"><label for="cw-client-name">Nome ou negócio *</label><input id="cw-client-name" maxlength="90" required placeholder="Ex.: Studio Criativo"></div>
    <div class="fields-two"><div class="field"><label for="cw-client-type">Segmento</label><select id="cw-client-type"><option>Autônomo</option><option>Comércio</option><option>Serviços</option><option>Educação</option><option>Tecnologia</option><option>Outro</option></select></div><div class="field"><label for="cw-client-contact">Contato (opcional)</label><input id="cw-client-contact" maxlength="120" placeholder="E-mail ou telefone"></div></div>
    <div class="field"><label for="cw-client-notes">Observações</label><textarea id="cw-client-notes" maxlength="500" rows="2"></textarea></div>
    <button class="btn primary" type="submit">Adicionar cliente</button>
   </form>
   <div class="divider" style="height:1px;background:var(--line);margin:22px 0"></div>
   <div class="split-head"><h2 class="card-title">Carteira de clientes</h2></div><div id="cw-client-list" class="list-stack"></div>
  </div>
  <div class="card">
   <div class="split-head"><h2 class="card-title">Nova campanha</h2><span class="chip neutral">Planejamento</span></div>
   <form id="cw-campaign-form">
    <div class="field"><label for="cw-campaign-name">Nome da campanha *</label><input id="cw-campaign-name" maxlength="100" required placeholder="Ex.: Semana de apresentação"></div>
    <div class="field"><label for="cw-campaign-client">Cliente</label><select id="cw-campaign-client"><option value="">Sem vínculo</option></select></div>
    <div class="fields-two"><div class="field"><label for="cw-campaign-goal">Objetivo</label><select id="cw-campaign-goal"><option>Reconhecimento</option><option>Engajamento</option><option>Leads</option><option>Vendas</option><option>Educação</option></select></div><div class="field"><label for="cw-campaign-date">Data prevista</label><input id="cw-campaign-date" type="date" min="${today()}"></div></div>
    <div class="field"><label for="cw-campaign-audience">Público e contexto</label><textarea id="cw-campaign-audience" maxlength="500" rows="2" placeholder="Descreva o público e a necessidade"></textarea></div>
    <div class="field"><label for="cw-campaign-brief">Briefing / entregáveis</label><textarea id="cw-campaign-brief" maxlength="1200" rows="3"></textarea></div>
    <button class="btn primary" type="submit">Criar campanha</button>
   </form>
  </div>
 </div>
 <div class="card" style="margin-top:20px">
  <div class="split-head"><div><h2 class="card-title">Campanhas e fluxo de aprovação</h2><p class="hint">Aprovação é um registro interno; não publica automaticamente nas redes.</p></div><button id="cw-export" class="btn ghost small" type="button">Exportar JSON</button></div>
  <div id="cw-campaign-list" class="list-stack"></div>
 </div>
 <div class="card" style="margin-top:20px">
  <div class="split-head"><div><h2 class="card-title">Resultados informados</h2><p class="hint">Registre números observados nas plataformas. Não são métricas obtidas automaticamente.</p></div></div>
  <form id="cw-metric-form" class="fields-two">
   <div class="field"><label for="cw-metric-campaign">Campanha</label><select id="cw-metric-campaign" required><option value="">Selecione</option></select></div>
   <div class="field"><label for="cw-metric-reach">Alcance observado</label><input id="cw-metric-reach" type="number" min="0" max="1000000000" step="1" required></div>
   <div class="field"><label for="cw-metric-engagement">Interações observadas</label><input id="cw-metric-engagement" type="number" min="0" max="1000000000" step="1" value="0"></div>
   <div class="field"><label for="cw-metric-date">Data da medição</label><input id="cw-metric-date" type="date" value="${today()}" required></div>
   <div class="form-actions"><button class="btn primary" type="submit">Registrar resultado</button></div>
  </form>
  <div id="cw-metric-list" class="list-stack" style="margin-top:16px"></div>
 </div>
 <p class="hint" id="commercial-status" role="status" aria-live="polite">Dados armazenados localmente neste navegador. Não compartilhe este dispositivo sem encerrar sua sessão.</p>`;
 footer.parentNode.insertBefore(section,footer);
}
function render(){
 if(!$('view-commercial'))return;
 $('cw-client-count').textContent=data.clients.length;
 $('cw-campaign-count').textContent=data.campaigns.length;
 $('cw-review-count').textContent=data.campaigns.filter(c=>c.status==='Em aprovação').length;
 $('cw-done-count').textContent=data.campaigns.filter(c=>c.status==='Concluída').length;
 $('cw-client-list').innerHTML=data.clients.length?data.clients.map(c=>`<div class="post-item"><div class="post-top"><div><div class="post-name">${esc(c.name)}</div><div class="meta-line">${esc(c.type)} · ${esc(c.contact||'Sem contato')}</div></div><button class="btn danger small" data-cw-delete-client="${esc(c.id)}" type="button">Excluir</button></div><p class="meta-line">${esc(c.notes||'')}</p></div>`).join(''):'<div class="empty">Nenhum cliente cadastrado.</div>';
 $('cw-campaign-client').innerHTML='<option value="">Sem vínculo</option>'+data.clients.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
 $('cw-metric-campaign').innerHTML='<option value="">Selecione</option>'+data.campaigns.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
 $('cw-campaign-list').innerHTML=data.campaigns.length?data.campaigns.slice().reverse().map(c=>`<article class="post-item"><div class="post-top"><div><div class="post-name">${esc(c.name)}</div><div class="meta-line">${esc(clientName(c.clientId))} · ${esc(c.goal)} · ${esc(c.date||'Sem data')}</div></div><span class="chip ${c.status==='Concluída'?'':'neutral'}">${esc(c.status)}</span></div><p class="post-copy" style="display:block;white-space:pre-wrap">${esc(c.audience||'')}${c.brief?'\n'+esc(c.brief):''}</p><div class="post-actions"><button class="btn ghost small" data-cw-status="${esc(c.id)}" type="button">Avançar etapa</button><button class="btn danger small" data-cw-delete-campaign="${esc(c.id)}" type="button">Excluir</button></div></article>`).join(''):'<div class="empty">Crie a primeira campanha para organizar o trabalho.</div>';
 $('cw-metric-list').innerHTML=data.campaigns.some(c=>Array.isArray(c.metrics)&&c.metrics.length)?data.campaigns.flatMap(c=>(c.metrics||[]).map(m=>({campaign:c.name,...m}))).reverse().map(m=>`<div class="post-item"><div class="post-name">${esc(m.campaign)}</div><div class="meta-line">${esc(m.date)} · Alcance: ${Number(m.reach).toLocaleString('pt-BR')} · Interações: ${Number(m.engagement).toLocaleString('pt-BR')}</div></div>`).join(''):'<div class="empty">Nenhuma métrica registrada.</div>';
}
const stages=['Planejamento','Em produção','Em aprovação','Aprovada','Concluída'];
function nextStage(c){const i=stages.indexOf(c.status);c.status=stages[Math.min(i+1,stages.length-1)];}
function bind(){
 $('cw-client-form').addEventListener('submit',e=>{e.preventDefault();const name=$('cw-client-name').value.trim();if(!name)return;data.clients.push({id:uid(),name,type:$('cw-client-type').value,contact:$('cw-client-contact').value.trim(),notes:$('cw-client-notes').value.trim()});e.target.reset();save();render();});
 $('cw-campaign-form').addEventListener('submit',e=>{e.preventDefault();const name=$('cw-campaign-name').value.trim();if(!name)return;data.campaigns.push({id:uid(),name,clientId:$('cw-campaign-client').value,goal:$('cw-campaign-goal').value,date:$('cw-campaign-date').value,audience:$('cw-campaign-audience').value.trim(),brief:$('cw-campaign-brief').value.trim(),status:'Planejamento',metrics:[],createdAt:new Date().toISOString()});e.target.reset();save();render();});
 $('cw-metric-form').addEventListener('submit',e=>{e.preventDefault();const c=data.campaigns.find(x=>x.id===$('cw-metric-campaign').value);if(!c)return;c.metrics.push({reach:Number($('cw-metric-reach').value),engagement:Number($('cw-metric-engagement').value||0),date:$('cw-metric-date').value});e.target.reset();$('cw-metric-date').value=today();save();render();});
 $('view-commercial').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.cwStatus){const c=data.campaigns.find(x=>x.id===b.dataset.cwStatus);if(c){nextStage(c);save();render();}}if(b.dataset.cwDeleteClient){data.clients=data.clients.filter(x=>x.id!==b.dataset.cwDeleteClient);data.campaigns.forEach(c=>{if(c.clientId===b.dataset.cwDeleteClient)c.clientId='';});save();render();}if(b.dataset.cwDeleteCampaign){data.campaigns=data.campaigns.filter(x=>x.id!==b.dataset.cwDeleteCampaign);save();render();}});
 $('cw-export').addEventListener('click',()=>{const blob=new Blob([JSON.stringify({schema:1,exportedAt:new Date().toISOString(),...data},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='alcance-workspace-comercial.json';a.click();URL.revokeObjectURL(url);});
}
mount();if($('view-commercial')){bind();render();window.AlcanceCommercialWorkspace={version:'5.4.0',exportData:()=>JSON.parse(JSON.stringify(data)),refresh:render};}
})();