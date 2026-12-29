function renderCaption(){
  const session=!home&&!launch;
  const topic=session?(cfg.title||unnamedSession()):require('edition').name;
  // The window is Circus until the first message, but its empty chat already has a row in the sidebar.
  const chatName=session?topic:'New chat';
  const folder=st.folder.split(/[\\/]/).filter(Boolean).at(-1)||st.folder;
  const title=session?`${topic} — ${folder} · ${HH().name}`:topic;
  if(panels)$('paneTitle').disabled=!session;
  $('topic').textContent=topic;
  if(panels)$('paneTitle').querySelector('bdi').textContent=$('paneTitle').title=chatName;
  if($('caption').title===title)return;
  $('caption').title=document.title=title;
  host.caption(window,title);
}
