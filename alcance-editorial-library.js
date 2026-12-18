/* Alcance Studio · Biblioteca editorial local 5.4.3
 * Regras determinísticas; não é LLM. Não inventa dados, preços, datas ou resultados.
 */
(function(root){
'use strict';
const SEGMENTS=[
 {id:'comercio',label:'Comércio',terms:['loja','produto','vitrine','varejo','comercio','compra','oferta','promocao','lancamento','catalogo'],lead:'Apresente o produto com clareza e ajude o público a avaliar se ele atende à sua necessidade.',steps:['Destaque características confirmadas.','Explique condições e disponibilidade somente quando informadas.','Convide o público a consultar os detalhes.'],cta:'Quer saber mais sobre este produto? Consulte os canais oficiais e tire suas dúvidas.'},
 {id:'servicos',label:'Serviços',terms:['servico','servicos','consultoria','atendimento','manutencao','suporte','assessoria','profissional'],lead:'Explique o serviço, o contexto em que pode ser útil e como obter informações confiáveis.',steps:['Descreva o que está incluído.','Informe requisitos e limites conhecidos.','Explique como funciona o contato ou atendimento.'],cta:'Tem dúvidas sobre o serviço? Entre em contato para conhecer escopo e condições.'},
 {id:'educacao',label:'Educação',terms:['curso','aula','educacao','escola','aprendizagem','ensino','estudo','formacao','treinamento','capacitação','capacitar'],lead:'Transforme o assunto em uma oportunidade de aprendizagem, respeitando o nível de conhecimento do público.',steps:['Apresente o conceito central.','Organize a explicação em etapas simples.','Sugira uma aplicação ou reflexão prática.'],cta:'Qual ponto você gostaria de aprofundar? Compartilhe sua dúvida.'},
 {id:'tecnologia',label:'Tecnologia',terms:['tecnologia','software','sistema','aplicativo','ia','inteligencia artificial','dados','automacao','digital','plataforma','seguranca cibernetica'],lead:'Explique a tecnologia pelo problema que aborda, seu funcionamento e seus limites conhecidos.',steps:['Identifique a necessidade ou problema.','Descreva a funcionalidade confirmada.','Diferencie capacidade disponível de possibilidade futura.'],cta:'Quer entender melhor a aplicação? Envie sua pergunta.'},
 {id:'saude_institucional',label:'Saúde institucional',terms:['saude','saúde','prevencao','prevenção','bem-estar','bem estar','campanha de vacinação','vacina','institucional','publica','pública'],lead:'Comunique com clareza, acolhimento e responsabilidade, priorizando orientação institucional e fontes oficiais.',steps:['Use linguagem acessível e não alarmista.','Não apresente diagnóstico ou tratamento individual.','Oriente a consulta a fontes e profissionais habilitados.'],cta:'Para orientações específicas, consulte os canais oficiais de saúde e um profissional habilitado.'},
 {id:'negocios',label:'Negócios',terms:['empresa','negocio','negócio','marca','empreendedor','empreendedorismo','gestao','gestão','estrategia','estratégia','b2b','cliente'],lead:'Construa uma comunicação empresarial objetiva, conectando contexto, proposta e relacionamento.',steps:['Apresente o contexto do negócio.','Explique a proposta com fatos verificáveis.','Convide a uma conversa adequada ao objetivo.'],cta:'Vamos conversar sobre necessidades e possibilidades? Entre em contato.'}
];
const STOP=new Set(['para','com','uma','que','dos','das','por','sobre','como','esta','este','mais','sem','nos','nas','pelo','pela','seu','sua','e','de','do','da','em','no','na','o','a']);
function norm(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();}
function tokens(s){return norm(s).match(/[a-z0-9]+/g)?.filter(x=>x.length>2&&!STOP.has(x))||[];}
function classify(topic){
 const raw=norm(topic),ts=tokens(topic);let best={segment:'geral',label:'Geral',score:0};
 for(const s of SEGMENTS){let score=0;for(const term of s.terms){const t=norm(term);if(raw.includes(t))score+=t.includes(' ')?3:2;}for(const t of ts)if(s.terms.some(x=>tokens(x).includes(t)))score+=1;if(score>best.score)best={segment:s.id,label:s.label,score};}
 return best;
}
function create(data={}){
 const topic=String(data.topic||'').trim(),audience=String(data.audience||'').trim(),facts=String(data.facts||'').split(/\n+/).map(x=>x.trim()).filter(Boolean).slice(0,8),tone=data.tone==='profissional'?'profissional e preciso':data.tone==='direto'?'direto e conciso':'próximo e acolhedor',segment=classify(topic);
 const spec=SEGMENTS.find(s=>s.id===segment.segment);
 const lead=spec?.lead||'Apresente o assunto com contexto, informação confiável e atenção aos detalhes.';
 const steps=spec?.steps||['Explique o conceito central.','Apresente informações verificáveis.','Indique uma forma responsável de aprofundar o tema.'];
 const cta={informar:'Consulte as informações disponíveis e avalie o que é relevante para sua realidade.',educar:'Salve este conteúdo para consultar depois e confira as informações nas fontes adequadas.',conversar:'Qual ponto deste assunto você gostaria de aprofundar? Conte nos comentários.',divulgar:'Para conhecer condições e detalhes, consulte o canal oficial de atendimento.'}[data.goal]||'Consulte as informações disponíveis e avalie o que é relevante para sua realidade.';
 const context=[audience?'Público: '+audience+'.':'','Tom: '+tone+'.'].filter(Boolean).join('\n');
 const evidence=facts.length?'Informações fornecidas no briefing:\n'+facts.map((x,i)=>(i+1)+'. '+x).join('\n'):'Não foram fornecidos dados específicos. Confirme características, preços, datas, condições e resultados antes de divulgar; nenhum deles será presumido.';
 const body=[topic,lead,context,'Pontos para desenvolver:\n'+steps.map((x,i)=>(i+1)+'. '+x).join('\n'),evidence,cta].filter(Boolean).join('\n\n');
 const educational=[topic,'ENTENDA O TEMA',lead,context,'Roteiro de aprendizagem:\n'+steps.map((x,i)=>(i+1)+'. '+x).join('\n'),evidence,'Antes de aplicar, confirme as informações e considere o contexto de cada pessoa.'].filter(Boolean).join('\n\n');
 const conversational=[topic,'VAMOS CONVERSAR',audience?'Uma conversa com '+audience+':':'Uma conversa sobre este assunto:',lead,facts.length?'O que foi informado:\n'+facts.map(x=>'• '+x).join('\n'):'Quais dúvidas ainda precisam ser respondidas? Evite conclusões sem dados suficientes.','Qual é sua principal dúvida ou experiência sobre este tema? Conte nos comentários.'].filter(Boolean).join('\n\n');
 const suffix=String(data.tags||'').trim();const add=s=>suffix?s+'\n\n'+suffix:s;
 return {informativa:add(body),educativa:add(educational),convite:add(conversational),alt:data.visual?String(data.visual).trim().replace(/[.\s]+$/,'')+'.':'Pendente: descreva somente o que estiver visível na imagem final antes de publicar.',kind:segment.segment==='geral'?'tema':segment.segment,segment:segment.label};
}
root.AlcanceEditorialLibrary={version:'5.4.3',segments:SEGMENTS.map(s=>({id:s.id,label:s.label})),classify,create};
})(typeof window!=='undefined'?window:globalThis);
