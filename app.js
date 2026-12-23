"use strict";
const SUPABASE_URL="https://vaumdktlszqixblbwjwk.supabase.co";
const SUPABASE_KEY="sb_publishable_ul-gAJnsFwWsvdvXJivOVw_jcXSXV0b";
const supabaseClient=window.supabase?.createClient?window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY):null;
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let timer,searchAbort;
const ANILIST="https://graphql.anilist.co";
function read(key){try{return JSON.parse(localStorage.getItem(key)||"[]")}catch{return []}}
function save(key,values){localStorage.setItem(key,JSON.stringify(values))}
const LIBRARY_TABLE="user_anime_library";

const PROGRESS_TABLE="user_episode_progress";
let activeEpisode=null,lastProgressSave=0,availableEpisodes=[],currentEpisodeIndex=-1;
function localEpisodeProgress(){try{return JSON.parse(localStorage.getItem("novo-episode-progress")||"[]")}catch{return []}}
function setLocalEpisodeProgress(rows){try{localStorage.setItem("novo-episode-progress",JSON.stringify(rows.slice(0,30)))}catch(error){console.warn("Local playback progress unavailable",error)}}
function timeLabel(value){const seconds=Math.max(0,Math.floor(Number(value)||0));return Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0")}
async function saveActiveEpisodeProgress(force=false,completed=false){
 const video=$("#watchVideo")||$("#detailVideo"),episode=activeEpisode;if(!video||!episode)return;
 const now=Date.now();if(!force&&now-lastProgressSave<10000)return;lastProgressSave=now;
 const position=completed?0:Math.max(0,Number(video.currentTime)||0),duration=Number.isFinite(video.duration)?video.duration:null;
 const local=localEpisodeProgress().filter(item=>Number(item.episode_id)!==Number(episode.id));
 if(!completed&&position>2)local.unshift({episode_id:Number(episode.id),anime_id:Number(episode.anime_id),episode_number:Number(episode.episode_number),position_seconds:position,duration_seconds:duration,updated_at:new Date().toISOString()});
 setLocalEpisodeProgress(local);
 if(!supabaseClient)return;
 try{
  const {data,error:userError}=await supabaseClient.auth.getUser();if(userError)throw userError;
  const user=data?.user;if(!user)return;
  let result;
  if(completed||position<=2)result=await supabaseClient.from(PROGRESS_TABLE).delete().eq("user_id",user.id).eq("episode_id",Number(episode.id));
  else result=await supabaseClient.from(PROGRESS_TABLE).upsert({user_id:user.id,episode_id:Number(episode.id),anime_id:Number(episode.anime_id),episode_number:Number(episode.episode_number),position_seconds:position,duration_seconds:duration,updated_at:new Date().toISOString()},{onConflict:"user_id,episode_id"});
  if(result.error)throw result.error;
 }catch(error){console.warn("Playback progress cloud sync failed; local progress is retained",error)}
}
function updateEpisodeControls(){
 const previous=$("#watchPreviousEpisodeButton")||$("#previousEpisodeButton"),next=$("#watchNextEpisodeButton")||$("#nextEpisodeButton"),label=$("#watchEpisodePosition")||$("#detailEpisodePosition");
 if(previous)previous.disabled=currentEpisodeIndex<=0;
 if(next)next.disabled=currentEpisodeIndex<0||currentEpisodeIndex>=availableEpisodes.length-1;
 if(label)label.textContent=currentEpisodeIndex>=0?"Episode "+availableEpisodes[currentEpisodeIndex].episode_number+" of "+availableEpisodes.length:"Choose an episode";
}
function startEpisode(ep,animeId,resumeAt=0,skipSave=false,autoplay=false){
 const video=$("#watchVideo")||$("#detailVideo");if(!video)return;
 if(activeEpisode&&!skipSave)saveActiveEpisodeProgress(true,false);
 currentEpisodeIndex=availableEpisodes.findIndex(item=>Number(item.id)===Number(ep.id));
 updateEpisodeControls();
 video.onpause=null;video.ontimeupdate=null;video.onended=null;video.onloadedmetadata=null;
 activeEpisode={id:Number(ep.id),anime_id:Number(animeId),episode_number:Number(ep.episode_number)};
 const nowPlaying=$("#watchNowPlaying")||$("#detailNowPlaying");if(nowPlaying)nowPlaying.textContent="Episode "+ep.episode_number+(ep.episode_title?" — "+ep.episode_title:"");
 video.hidden=false;video.src=ep.watch_url;video.load();
 video.onloadedmetadata=()=>{if(resumeAt>0&&Number.isFinite(video.duration))video.currentTime=Math.min(resumeAt,Math.max(0,video.duration-1));if(autoplay)video.play().catch(()=>{const label=$("#watchEpisodePosition")||$("#detailEpisodePosition");if(label)label.textContent="Next episode ready · press play";});};
 video.ontimeupdate=()=>saveActiveEpisodeProgress(false,false);
 video.onpause=()=>saveActiveEpisodeProgress(true,false);
 video.onended=()=>{
  saveActiveEpisodeProgress(true,true);
  const next=availableEpisodes[currentEpisodeIndex+1];
  if(next)startEpisode(next,animeId,0,true,true);
  else {const label=$("#watchEpisodePosition")||$("#detailEpisodePosition");if(label)label.textContent="You’re up to date";}
 };
 video.scrollIntoView({behavior:"smooth",block:"center"});
}
async function loadContinueWatching(){
 const section=$("#continueWatchingSection"),grid=$("#continueWatchingGrid");if(!section||!grid)return;
 try{
  let rows=[],user=null;
  if(supabaseClient){const {data,error}=await supabaseClient.auth.getUser();if(error)throw error;user=data?.user||null}
  if(user){const {data,error}=await supabaseClient.from(PROGRESS_TABLE).select("episode_id,anime_id,episode_number,position_seconds,duration_seconds,updated_at").eq("user_id",user.id).order("updated_at",{ascending:false}).limit(20);if(error)throw error;const remote=data||[],remoteIds=new Set(remote.map(row=>Number(row.episode_id)));rows=[...remote,...localEpisodeProgress().filter(row=>!remoteIds.has(Number(row.episode_id)))].sort((a,b)=>new Date(b.updated_at)-new Date(a.updated_at))}
  else rows=localEpisodeProgress().sort((a,b)=>new Date(b.updated_at)-new Date(a.updated_at));
  const unique=[],seen=new Set();for(const row of rows){const key=String(row.episode_id);if(!seen.has(key)){seen.add(key);unique.push(row)}}
  if(!unique.length){section.hidden=true;return}
  const ids=[...new Set(unique.map(row=>Number(row.anime_id)).filter(id=>Number.isInteger(id)&&id>0))];
  const titles=await catalogueByIds(ids),byId=new Map(titles.map(item=>[Number(item.id),item]));
  const cards=unique.filter(row=>byId.has(Number(row.anime_id))).slice(0,12).map(row=>{
   const anime=byId.get(Number(row.anime_id)),duration=Number(row.duration_seconds)||0,position=Number(row.position_seconds)||0,pct=duration>0?Math.min(100,Math.round(position/duration*100)):0;
   const href="./watch.html?animeId="+encodeURIComponent(row.anime_id)+"&episode="+encodeURIComponent(row.episode_id);
   return '<a class="continue-card" href="'+href+'"><img src="'+esc(anime.image)+'" alt="'+esc(anime.title)+' poster" loading="lazy"><span class="continue-card-copy"><strong>'+esc(anime.title)+'</strong><span>Episode '+esc(row.episode_number)+'</span><span class="continue-progress"><i style="width:'+pct+'%"></i></span><small>Resume at '+timeLabel(position)+'</small></span></a>';
  });
  if(!cards.length){section.hidden=true;return}
  grid.innerHTML=cards.join("");section.hidden=false;
 }catch(error){console.warn("Continue Watching could not load",error);section.hidden=true}
}

async function syncLibrary(){
 if(!supabaseClient)return false;
 const {data:userData,error:userError}=await supabaseClient.auth.getUser();
 if(userError)throw userError;
 const user=userData?.user;if(!user)return false;
 const localList=[...new Set(read("novo-list").map(Number).filter(id=>Number.isInteger(id)&&id>0))];
 const localHistory=[...new Set(read("novo-history").map(Number).filter(id=>Number.isInteger(id)&&id>0))];
 const {data:remote,error:readError}=await supabaseClient.from(LIBRARY_TABLE).select("anime_id,list_type,created_at").eq("user_id",user.id);
 if(readError)throw readError;
 const rows=remote||[],known=new Set(rows.map(row=>row.list_type+":"+row.anime_id));
 const pending=[];
 for(const id of localList)if(!known.has("list:"+id))pending.push({user_id:user.id,anime_id:id,list_type:"list"});
 for(const id of localHistory)if(!known.has("history:"+id))pending.push({user_id:user.id,anime_id:id,list_type:"history"});
 if(pending.length){const {error}=await supabaseClient.from(LIBRARY_TABLE).upsert(pending,{onConflict:"user_id,anime_id,list_type",ignoreDuplicates:true});if(error)throw error}
 const {data:allRows,error:finalError}=await supabaseClient.from(LIBRARY_TABLE).select("anime_id,list_type,created_at").eq("user_id",user.id);
 if(finalError)throw finalError;
 const merge=(type,local,limit)=>{const remoteIds=(allRows||[]).filter(row=>row.list_type===type).sort((a,b)=>new Date(b.created_at)-new Date(a.created_at)).map(row=>Number(row.anime_id)).filter(id=>Number.isInteger(id)&&id>0);return [...local,...remoteIds.filter(id=>!local.includes(id))].slice(0,limit)};
 save("novo-list",merge("list",localList,500));
 save("novo-history",merge("history",localHistory,100));
 return true;
}
async function request(query,variables={},signal){
 const response=await fetch(ANILIST,{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({query,variables}),signal:signal||AbortSignal.timeout(15000)});
 if(!response.ok)throw new Error("Catalogue request failed ("+response.status+")");
 const json=await response.json();if(json.errors?.length)throw new Error(json.errors[0].message);return json.data;
}
const DETAIL_CACHE_KEY="novo-anime-details-v1";
function rememberDetails(items){try{const cache=JSON.parse(localStorage.getItem(DETAIL_CACHE_KEY)||"{}");for(const item of items||[])if(item?.id)cache[item.id]={...item,cachedAt:Date.now()};const keys=Object.keys(cache).sort((a,b)=>(cache[b].cachedAt||0)-(cache[a].cachedAt||0));for(const key of keys.slice(80))delete cache[key];localStorage.setItem(DETAIL_CACHE_KEY,JSON.stringify(cache))}catch(error){console.warn("Anime detail cache unavailable",error)}}
function cachedDetail(id){try{const item=JSON.parse(localStorage.getItem(DETAIL_CACHE_KEY)||"{}")[id];return item&&Date.now()-(item.cachedAt||0)<7*24*60*60*1000?item:null}catch{return null}}
const CARD_QUERY=`query($sort:[MediaSort],$format:MediaFormat,$search:String){Page(page:1,perPage:24){media(type:ANIME,isAdult:false,sort:$sort,format:$format,search:$search){id title{english romaji} coverImage{large extraLarge} bannerImage averageScore seasonYear format description(asHtml:false) genres episodes status studios(isMain:true){nodes{name}}}}}`;
function normalize(x){return{id:x.id,title:x.title?.english||x.title?.romaji||"Untitled anime",image:x.coverImage?.extraLarge||x.coverImage?.large||"",banner:x.bannerImage||x.coverImage?.large||"",score:x.averageScore||0,year:x.seasonYear||"",format:x.format||"",description:(x.description||"").replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim(),genres:x.genres||[],episodes:x.episodes||null,status:x.status||"",studios:x.studios?.nodes?.map(s=>s.name)||[]}}
async function catalogue({sort="POPULARITY_DESC",format=null,search=""}={}){const variables={sort:[sort]};if(format)variables.format=format;if(search)variables.search=search;const data=await request(CARD_QUERY,variables);const items=(data.Page?.media||[]).map(normalize);rememberDetails(items);return items}
async function catalogueByIds(ids){const clean=[...new Set(ids.map(Number).filter(id=>Number.isInteger(id)&&id>0))].slice(0,100);if(!clean.length)return[];const query=`query($ids:[Int]){Page(page:1,perPage:100){media(id_in:$ids,type:ANIME,isAdult:false){id title{english romaji} coverImage{large extraLarge} bannerImage averageScore seasonYear format description(asHtml:false) genres episodes status studios(isMain:true){nodes{name}}}}}`;const data=await request(query,{ids:clean});const items=(data.Page?.media||[]).map(normalize);rememberDetails(items);const byId=new Map(items.map(item=>[item.id,item]));return clean.map(id=>byId.get(id)).filter(Boolean)}
function card(anime){return `<article class="anime-card" tabindex="0" role="link" aria-label="View ${esc(anime.title)}" data-id="${anime.id}"><div class="poster-wrap"><img src="${esc(anime.image)}" alt="${esc(anime.title)} poster" loading="lazy" decoding="async"><span class="score-badge">${anime.score?anime.score+"%":"NEW"}</span></div><div class="card-info"><h3>${esc(anime.title)}</h3><p>${anime.year||"Anime"} · ${esc(anime.format)}</p></div></article>`}
function render(target,items){if(target)target.innerHTML=items.length?items.map(card).join(""):'<p class="loading-card">No anime found. Try another search.</p>'}
function goToAnime(id){location.href="./anime.html?id="+encodeURIComponent(id)}
async function loadHome(){const popularEl=$("#pageAnimeGrid"),topEl=$("#homeTopGrid"),hero=$("#heroArt");if(popularEl)popularEl.innerHTML='<p class="loading-card">Loading popular anime…</p>';if(topEl)topEl.innerHTML='<p class="loading-card">Loading top rated anime…</p>';
 const popularTask=catalogue().then(items=>{render(popularEl,items);if(hero&&items[0]){const a=items[0];if(a.banner)hero.style.backgroundImage='linear-gradient(90deg,#100b18,transparent),url("'+a.banner+'")';const caption=$("#heroCaption");if(caption)caption.textContent=a.title}}).catch(error=>{console.error(error);if(popularEl)popularEl.innerHTML='<p class="loading-card">Popular anime could not load. Check your connection and retry.</p>'});
 const topTask=catalogue({sort:"SCORE_DESC"}).then(items=>render(topEl,items.slice(0,12))).catch(error=>{console.error(error);if(topEl)topEl.innerHTML='<p class="loading-card">Top rated list is temporarily unavailable.</p>'});loadContinueWatching();await Promise.allSettled([popularTask,topTask])}
async function loadGrid(){const grid=$("#pageAnimeGrid");if(!grid)return;const page=grid.dataset.page||"discover";if(page==="account"){grid.innerHTML='<p class="loading-card">Manage your NOVOCAIN account above.</p>';return}
 if(page==="my-list"||page==="history"){let syncWarning="";if(supabaseClient){try{await syncLibrary()}catch(error){console.warn("Cloud library sync unavailable; keeping this device's list",error);syncWarning='<p class="loading-card">Cloud sync is unavailable right now. Your saved titles on this device are still safe.</p>'}}const ids=read(page==="my-list"?"novo-list":"novo-history");if(!ids.length){grid.innerHTML=syncWarning+'<p class="loading-card">Nothing here yet. Explore anime and save titles or mark them watched.</p>';return}try{const items=await catalogueByIds(ids);render(grid,items);if(syncWarning)grid.insertAdjacentHTML("afterbegin",syncWarning);if(!items.length)grid.innerHTML=syncWarning+'<p class="loading-card">Your saved titles could not be found in the catalogue.</p>'}catch(error){console.error(error);grid.innerHTML=syncWarning+'<p class="loading-card">Could not retrieve saved titles. Please retry.</p>'}return}
 grid.innerHTML='<p class="loading-card">Loading anime…</p>';try{const items=await catalogue({sort:page==="top-rated"?"SCORE_DESC":"POPULARITY_DESC",format:page==="movies"?"MOVIE":null});render(grid,items)}catch(error){console.error(error);grid.innerHTML='<p class="loading-card">Anime catalogue is unavailable. Check your connection and retry.</p>'}}
function renderSourceLookup(anime){
 const panel=$("#animeSourcePanel"),button=$("#findEpisodesButton"),status=$("#sourceLookupStatus"),videos=$("#sourceYoutubeResults"),player=$("#sourceYoutubePlayer");
 if(!panel||!button)return;
 if(!supabaseClient){button.disabled=true;status.textContent="Episode search is unavailable because the connection could not be initialized.";return}
 button.addEventListener("click",async()=>{
  button.disabled=true;status.textContent="Searching YouTube for embeddable episode matches…";videos.replaceChildren();player.replaceChildren();
  try{
   const {data:sessionData,error:sessionError}=await supabaseClient.auth.getSession();if(sessionError)throw sessionError;
   if(!sessionData.session){status.textContent="Sign in to find episodes. ";const link=document.createElement("a");link.href="./account.html";link.textContent="Open Account";status.append(link);return}
   const {data,error}=await supabaseClient.functions.invoke("anime-sources",{body:{title:anime.title,region:"UG"}});
   if(error)throw error;if(data?.error)throw new Error(data.error);
   const yt=data.youtube||{};
   if(yt.videos?.length){
    const heading=document.createElement("h3");heading.textContent="YouTube matches";videos.append(heading);
    yt.videos.forEach(video=>{
     const item=document.createElement("button");item.type="button";item.className="source-video-choice";item.setAttribute("aria-label","Play "+video.title);
     if(video.thumbnail){const img=document.createElement("img");img.src=video.thumbnail;img.alt="";img.loading="lazy";item.append(img)}
     const copy=document.createElement("span");copy.className="source-video-copy";const title=document.createElement("strong");title.textContent=video.title;const channel=document.createElement("small");channel.textContent="Channel: "+(video.channel||"Unknown")+" · YouTube";copy.append(title,channel);item.append(copy);
     item.addEventListener("click",()=>{
      location.href="./watch.html?animeId="+encodeURIComponent(anime.id)+"&youtube="+encodeURIComponent(video.id)+"&videoTitle="+encodeURIComponent(video.title);
     });videos.append(item);
    });
    status.textContent="Found "+yt.videos.length+" embeddable YouTube matches. Check each title and channel; search results are not verified episode or rights information.";
   }else{
    const p=document.createElement("p");p.className="source-empty";p.textContent=yt.error||"No embeddable YouTube matches were found. Try again later.";videos.append(p);
    status.textContent=yt.configured===false?"YouTube search is not configured yet. The project owner must add the YOUTUBE_API_KEY secret in Supabase.":"No results found for this title.";
   }
  }catch(error){console.error("Episode search failed",error);status.textContent=error.message||"Could not find episodes. Please try again."}
  finally{button.disabled=false}
 });
}
function renderEpisodeGenerator(anime){
 const button=$("#episodeGeneratorButton"),status=$("#episodeGeneratorStatus"),list=$("#generatedEpisodeList");
 if(!button||!status||!list)return;
 const count=Math.max(0,Math.min(500,Math.floor(Number(anime.episodes)||0)));
 if(!count){button.disabled=true;status.textContent="AniList has not supplied an episode count for this title.";return}
 button.addEventListener("click",()=>{
  button.disabled=true;list.replaceChildren();
  status.textContent="Generated "+count+" episode slots from AniList. Choose Find source beside an episode to search for a playable match.";
  const fragment=document.createDocumentFragment();
  for(let number=1;number<=count;number++){
   const row=document.createElement("article");row.className="generated-episode-card";
   const heading=document.createElement("div");heading.className="generated-episode-heading";
   const name=document.createElement("strong");name.textContent="Episode "+number;
   const tag=document.createElement("span");tag.textContent="SOURCE NOT YET VERIFIED";heading.append(name,tag);
   const action=document.createElement("button");action.type="button";action.className="source-lookup-button generated-source-button";action.textContent="Find source";
   const result=document.createElement("div");result.className="generated-episode-results";result.setAttribute("aria-live","polite");
   action.addEventListener("click",async()=>{
    action.disabled=true;result.replaceChildren();const loading=document.createElement("p");loading.className="source-status";loading.textContent="Searching for Episode "+number+"…";result.append(loading);
    try{
     if(!supabaseClient)throw new Error("Episode search is unavailable. Refresh the page and try again.");
     const {data:sessionData,error:sessionError}=await supabaseClient.auth.getSession();if(sessionError)throw sessionError;
     if(!sessionData.session)throw new Error("Sign in to search for episode sources.");
     const {data,error}=await supabaseClient.functions.invoke("anime-sources",{body:{title:anime.title,episode:number,region:"UG"}});
     if(error)throw error;if(data?.error)throw new Error(data.error);
     const videos=data?.youtube?.videos||[];result.replaceChildren();
     if(!videos.length){const empty=document.createElement("p");empty.className="source-empty";empty.textContent=data?.youtube?.error||"No embeddable matches found for this episode.";result.append(empty);return}
     const note=document.createElement("p");note.className="source-status";note.textContent="Search matches only — check the video, channel and rights before watching.";result.append(note);
     videos.slice(0,5).forEach(video=>{
      const choice=document.createElement("button");choice.type="button";choice.className="source-video-choice";
      if(video.thumbnail){const image=document.createElement("img");image.src=video.thumbnail;image.alt="";image.loading="lazy";choice.append(image)}
      const copy=document.createElement("span");copy.className="source-video-copy";
      const title=document.createElement("strong");title.textContent=video.title;
      const channel=document.createElement("small");channel.textContent=(video.channel||"YouTube")+" · Episode "+number;
      copy.append(title,channel);choice.append(copy);
      choice.addEventListener("click",()=>{location.href="./watch.html?animeId="+encodeURIComponent(anime.id)+"&youtube="+encodeURIComponent(video.id)+"&episodeNumber="+number+"&videoTitle="+encodeURIComponent(video.title)});
      result.append(choice);
     });
    }catch(error){result.replaceChildren();const message=document.createElement("p");message.className="source-empty";message.textContent=error.message||"Could not find a source.";result.append(message)}
    finally{action.disabled=false}
   });
   row.append(heading,action,result);fragment.append(row);
  }
  list.append(fragment);button.textContent="Episode list generated";button.disabled=true;
 });
}
function safeHttps(value){try{const u=new URL(value);return u.protocol==="https:"?u.href:null}catch{return null}}
async function loadDetailEpisodes(animeId){
 const list=$("#detailEpisodeList");if(!list)return;
 if(!supabaseClient){list.textContent="Episode service is unavailable right now.";return}
 list.textContent="Loading available episodes…";
 try{
  const {data:userData,error:userError}=await supabaseClient.auth.getUser();if(userError)throw userError;const currentUser=userData?.user||null;
  const [{data,error},{data:adminData,error:adminError},{data:progressRows,error:progressError}]=await Promise.all([
   supabaseClient.from("anime_episodes").select("id,episode_number,episode_title,watch_url,download_url").eq("source","AniList").eq("anime_id",Number(animeId)).order("episode_number",{ascending:true}),
   supabaseClient.rpc("is_novocain_admin"),
   currentUser?supabaseClient.from(PROGRESS_TABLE).select("episode_id,position_seconds,duration_seconds").eq("user_id",currentUser.id).eq("anime_id",Number(animeId)):Promise.resolve({data:[],error:null})
  ]);
  if(error)throw error;if(progressError)throw progressError;
  availableEpisodes=(data||[]).filter(ep=>ep.watch_url&&safeHttps(ep.watch_url)).map(ep=>({...ep,watch_url:safeHttps(ep.watch_url)}));
  currentEpisodeIndex=-1;
  const progressByEpisode=new Map((progressRows||[]).map(row=>[Number(row.episode_id),row]));
  const localProgress=new Map(localEpisodeProgress().map(row=>[Number(row.episode_id),row]));
  const isAdmin=!adminError&&adminData===true;
  list.replaceChildren();
  if(!data?.length)list.textContent="No verified episodes have been added for this title yet.";
  for(const ep of data||[]){
   const row=document.createElement("article");row.className="detail-episode";
   const h=document.createElement("h3");h.textContent="Episode "+ep.episode_number+(ep.episode_title?" — "+ep.episode_title:"");row.append(h);
   if(ep.watch_url){const u=safeHttps(ep.watch_url);if(u){const b=document.createElement("a");const saved=progressByEpisode.get(Number(ep.id))||localProgress.get(Number(ep.id));b.href="./watch.html?animeId="+encodeURIComponent(animeId)+"&episode="+encodeURIComponent(ep.id);b.textContent=saved?.position_seconds>2?"▶ Resume · "+timeLabel(saved.position_seconds):"▶ Watch";row.append(b)}}
   if(ep.download_url){const u=safeHttps(ep.download_url);if(u){const a=document.createElement("a");a.href=u;a.target="_blank";a.rel="noopener noreferrer";a.textContent="Download";row.append(a)}}
   if(isAdmin){const remove=document.createElement("button");remove.type="button";remove.textContent="Remove";remove.addEventListener("click",async()=>{if(!confirm("Remove this episode record?"))return;remove.disabled=true;const {error:removeError}=await supabaseClient.from("anime_episodes").delete().eq("id",ep.id);if(removeError){alert(removeError.message);remove.disabled=false;return}await loadDetailEpisodes(animeId)});row.append(remove)}
   list.append(row);
  }
  updateEpisodeControls();
  if(isAdmin)renderEpisodeAdmin(animeId,list.parentElement);
 }catch(error){console.error("Episode lookup failed:",error);list.textContent="Episodes could not be loaded. Please try again later."}
}
function renderEpisodeAdmin(animeId,container){
 if($("#episodeAdminForm"))return;
 const panel=document.createElement("section");panel.className="detail-section";
 const heading=document.createElement("h3");heading.textContent="Admin · Add an episode";
 const form=document.createElement("form");form.id="episodeAdminForm";form.className="episode-admin-form";
 const fields=[["episodeAdminNumber","Episode number","number"],["episodeAdminTitle","Episode title","text"],["episodeAdminWatch","HTTPS watch URL","url"],["episodeAdminDownload","HTTPS download URL","url"]];
 for(const [id,label,type] of fields){const input=document.createElement("input");input.id=id;input.type=type;input.placeholder=label;input.setAttribute("aria-label",label);if(type==="number"){input.min="1";input.step="1"}form.append(input)}
 const submit=document.createElement("button");submit.type="submit";submit.textContent="Save episode";form.append(submit);
 const status=document.createElement("p");status.id="episodeAdminStatus";status.setAttribute("role","status");
 form.addEventListener("submit",async event=>{event.preventDefault();const number=Number($("#episodeAdminNumber").value),watch=$("#episodeAdminWatch").value.trim(),download=$("#episodeAdminDownload").value.trim();if(!Number.isInteger(number)||number<1){status.textContent="Enter a valid episode number.";return}if(!watch&&!download){status.textContent="Add a watch or download URL.";return}if((watch&&!safeHttps(watch))||(download&&!safeHttps(download))){status.textContent="Only valid HTTPS links are accepted.";return}submit.disabled=true;status.textContent="Saving episode…";try{const {error}=await supabaseClient.from("anime_episodes").insert({anime_id:Number(animeId),source:"AniList",tmdb_id:null,media_type:null,episode_number:number,episode_title:$("#episodeAdminTitle").value.trim()||null,watch_url:watch||null,download_url:download||null});if(error)throw error;form.reset();status.textContent="Episode saved.";await loadDetailEpisodes(animeId)}catch(error){status.textContent="Could not save: "+error.message}finally{submit.disabled=false}});
 panel.append(heading,form,status);container.append(panel);
}
function safeHttps(value){try{const u=new URL(value);return u.protocol==="https:"?u.href:null}catch{return null}}

async function loadWatchPage(){
 const root=$("#watchPage");if(!root)return;
 const params=new URLSearchParams(location.search),animeId=Number(params.get("animeId")),requestedEpisode=Number(params.get("episode")),youtubeId=params.get("youtube");
 if(!Number.isInteger(animeId)||animeId<=0){root.innerHTML='<p class="detail-state detail-error">This watch link is invalid. Return to Discover and choose an anime.</p>';return}
 const title=$("#watchAnimeTitle"),poster=$("#watchAnimePoster"),status=$("#watchStatus"),list=$("#watchEpisodeList");
 try{
  const [animeRows]=await Promise.all([catalogueByIds([animeId])]);
  const anime=animeRows[0];if(!anime)throw new Error("Anime details could not be found.");
  document.title="Watching "+anime.title+" | NOVOCAIN";title.textContent=anime.title;poster.src=anime.image;poster.alt=anime.title+" poster";
  const {data:userData,error:userError}=await supabaseClient.auth.getUser();if(userError)throw userError;const user=userData?.user||null;
  const [{data,error},{data:progressRows,error:progressError}]=await Promise.all([
   supabaseClient.from("anime_episodes").select("id,episode_number,episode_title,watch_url,download_url").eq("source","AniList").eq("anime_id",animeId).order("episode_number",{ascending:true}),
   user?supabaseClient.from(PROGRESS_TABLE).select("episode_id,position_seconds,duration_seconds").eq("user_id",user.id).eq("anime_id",animeId):Promise.resolve({data:[],error:null})
  ]);
  if(error)throw error;if(progressError)throw progressError;
  availableEpisodes=(data||[]).filter(ep=>ep.watch_url&&safeHttps(ep.watch_url)).map(ep=>({...ep,watch_url:safeHttps(ep.watch_url)}));
  const remote=new Map((progressRows||[]).map(row=>[Number(row.episode_id),row])),local=new Map(localEpisodeProgress().map(row=>[Number(row.episode_id),row]));
  list.replaceChildren();
  if(!availableEpisodes.length){list.innerHTML='<p class="detail-state">No playable episodes have been added for this title yet. Go back to anime details to find episodes or check again later.</p>'}
  availableEpisodes.forEach(ep=>{
   const saved=remote.get(Number(ep.id))||local.get(Number(ep.id)),item=document.createElement("button");
   item.type="button";item.className="watch-episode-choice";item.textContent="Episode "+ep.episode_number+(ep.episode_title?" · "+ep.episode_title:"")+(saved?.position_seconds>2?" · Resume "+timeLabel(saved.position_seconds):"");
   item.setAttribute("aria-current",String(Number(ep.id)===requestedEpisode));
   item.addEventListener("click",()=>{const progress=remote.get(Number(ep.id))||local.get(Number(ep.id));startEpisode(ep,animeId,Number(progress?.position_seconds)||0)});
   list.append(item);
  });
  const previous=$("#watchPreviousEpisodeButton"),next=$("#watchNextEpisodeButton");
  if(previous)previous.onclick=()=>{const ep=availableEpisodes[currentEpisodeIndex-1];if(ep)startEpisode(ep,animeId)};
  if(next)next.onclick=()=>{const ep=availableEpisodes[currentEpisodeIndex+1];if(ep)startEpisode(ep,animeId)};
  updateEpisodeControls();
  if(youtubeId){
   const frame=document.createElement("iframe");frame.src="https://www.youtube-nocookie.com/embed/"+encodeURIComponent(youtubeId)+"?rel=0";frame.title=params.get("videoTitle")||"YouTube video";frame.allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";frame.allowFullscreen=true;frame.referrerPolicy="strict-origin-when-cross-origin";$("#watchYoutubePlayer").append(frame);$("#watchYoutubePanel").hidden=false;$("#watchNowPlaying").textContent=(params.get("episodeNumber")?"Episode "+params.get("episodeNumber")+" · ":"")+(params.get("videoTitle")||"YouTube video");$("#watchVideo").hidden=true;
  }else{
   const requested=availableEpisodes.find(ep=>Number(ep.id)===requestedEpisode);
   if(requested){const saved=remote.get(requestedEpisode)||local.get(requestedEpisode);startEpisode(requested,animeId,Number(saved?.position_seconds)||0)}
   else if(availableEpisodes.length)status.textContent="Choose an episode to start watching.";
  }
 }catch(error){console.error("Watch page failed to load",error);status.textContent=error.message||"The player could not load. Please try again."}
}

async function loadWatchPage(){
 const root=$("#watchPage");if(!root)return;
 const params=new URLSearchParams(location.search),animeId=Number(params.get("animeId")),requestedEpisode=Number(params.get("episode")),youtubeId=params.get("youtube");
 if(!Number.isInteger(animeId)||animeId<=0){$("#watchStatus").textContent="This watch link is invalid. Return to Discover and choose an anime.";return}
 const title=$("#watchAnimeTitle"),poster=$("#watchAnimePoster"),status=$("#watchStatus"),list=$("#watchEpisodeList");
 try{
  const rows=await catalogueByIds([animeId]),anime=rows[0];if(!anime)throw new Error("Anime details could not be found.");
  document.title="Watching "+anime.title+" | NOVOCAIN";title.textContent=anime.title;$("#watchAnimeTitleAside").textContent=anime.title;poster.src=anime.image;poster.alt=anime.title+" poster";
  const {data:userData,error:userError}=await supabaseClient.auth.getUser();if(userError)throw userError;const user=userData?.user||null;
  const [{data,error},{data:progressRows,error:progressError}]=await Promise.all([
   supabaseClient.from("anime_episodes").select("id,episode_number,episode_title,watch_url,download_url").eq("source","AniList").eq("anime_id",animeId).order("episode_number",{ascending:true}),
   user?supabaseClient.from(PROGRESS_TABLE).select("episode_id,position_seconds,duration_seconds").eq("user_id",user.id).eq("anime_id",animeId):Promise.resolve({data:[],error:null})
  ]);
  if(error)throw error;if(progressError)throw progressError;
  availableEpisodes=(data||[]).filter(ep=>ep.watch_url&&safeHttps(ep.watch_url)).map(ep=>({...ep,watch_url:safeHttps(ep.watch_url)}));
  const remote=new Map((progressRows||[]).map(row=>[Number(row.episode_id),row])),local=new Map(localEpisodeProgress().map(row=>[Number(row.episode_id),row]));
  list.replaceChildren();
  if(!availableEpisodes.length)list.innerHTML='<p class="detail-state">No playable episodes have been added for this title yet.</p>';
  availableEpisodes.forEach(ep=>{const saved=remote.get(Number(ep.id))||local.get(Number(ep.id)),item=document.createElement("button");item.type="button";item.className="watch-episode-choice";item.textContent="Episode "+ep.episode_number+(ep.episode_title?" · "+ep.episode_title:"")+(saved?.position_seconds>2?" · Resume "+timeLabel(saved.position_seconds):"");item.setAttribute("aria-current",String(Number(ep.id)===requestedEpisode));item.addEventListener("click",()=>startEpisode(ep,animeId,Number(saved?.position_seconds)||0));list.append(item)});
  $("#watchPreviousEpisodeButton").onclick=()=>{const ep=availableEpisodes[currentEpisodeIndex-1];if(ep)startEpisode(ep,animeId)};
  $("#watchNextEpisodeButton").onclick=()=>{const ep=availableEpisodes[currentEpisodeIndex+1];if(ep)startEpisode(ep,animeId)};
  updateEpisodeControls();
  if(youtubeId){const frame=document.createElement("iframe");frame.src="https://www.youtube-nocookie.com/embed/"+encodeURIComponent(youtubeId)+"?rel=0";frame.title=params.get("videoTitle")||"YouTube video";frame.allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";frame.allowFullscreen=true;frame.referrerPolicy="strict-origin-when-cross-origin";$("#watchYoutubePlayer").append(frame);$("#watchYoutubePanel").hidden=false;$("#watchNowPlaying").textContent=(params.get("episodeNumber")?"Episode "+params.get("episodeNumber")+" · ":"")+(params.get("videoTitle")||"YouTube video");$("#watchVideo").hidden=true}
  else{const requested=availableEpisodes.find(ep=>Number(ep.id)===requestedEpisode);if(requested){const saved=remote.get(requestedEpisode)||local.get(requestedEpisode);startEpisode(requested,animeId,Number(saved?.position_seconds)||0)}else if(availableEpisodes.length)status.textContent="Choose an episode to start watching."}
 }catch(error){console.error("Watch page failed to load",error);status.textContent=error.message||"The player could not load. Please try again."}
}


async function loadAdminPanel(){
 const root=$("#adminPanel"),gate=$("#adminAccessGate"),workspace=$("#adminWorkspace");if(!root)return;
 const showGate=(message,link=false)=>{gate.hidden=false;gate.textContent=message;if(link){const a=document.createElement("a");a.href="./account.html";a.textContent="Go to account sign in";gate.append(" ",a)}};
 if(!supabaseClient){showGate("Admin services are unavailable. Refresh and try again.");return}
 try{
  const {data:sessionData,error:sessionError}=await supabaseClient.auth.getUser();if(sessionError)throw sessionError;
  const user=sessionData?.user;if(!user){showGate("Sign in with an administrator account to continue.",true);return}
  const {data:isAdmin,error:adminError}=await supabaseClient.rpc("is_novocain_admin");if(adminError)throw adminError;
  if(isAdmin!==true){showGate("Access denied. This account does not have NOVOCAIN administrator permissions.");return}
  gate.hidden=true;workspace.hidden=false;$("#adminSignedInAs").textContent=user.email||"Administrator";
  await refreshAdminDashboard();
  bindAdminControls();
 }catch(error){console.error("Admin panel access check failed",error);showGate(error.message||"Could not verify administrator access.")}
}
async function refreshAdminDashboard(){
 const episodeCount=$("#adminEpisodeCount"),pinCount=$("#adminPinnedCount"),recent=$("#adminRecentEpisodes");
 try{
  const [episodes,pins]=await Promise.all([
   supabaseClient.from("anime_episodes").select("id",{count:"exact",head:true}),
   supabaseClient.from("pinned_anime").select("id",{count:"exact",head:true})
  ]);
  if(episodes.error)throw episodes.error;if(pins.error)throw pins.error;
  episodeCount.textContent=episodes.count??"—";pinCount.textContent=pins.count??"—";
  const {data,error}=await supabaseClient.from("anime_episodes").select("id,anime_id,episode_number,episode_title,source,created_at").order("created_at",{ascending:false}).limit(6);if(error)throw error;
  const titles=await catalogueByIds((data||[]).map(x=>x.anime_id)),byId=new Map(titles.map(x=>[Number(x.id),x]));
  recent.replaceChildren();
  for(const ep of data||[]){const row=document.createElement("div");row.className="admin-recent-row";const name=document.createElement("strong");name.textContent=byId.get(Number(ep.anime_id))?.title||"Anime #"+ep.anime_id;const meta=document.createElement("span");meta.textContent="Episode "+ep.episode_number+" · "+(ep.source||"AniList");row.append(name,meta);recent.append(row)}
  if(!data?.length)recent.textContent="No episodes have been added yet.";
 }catch(error){console.error(error);$("#adminDashboardStatus").textContent="Some dashboard statistics could not be loaded: "+error.message}
}
async function loadAdminEpisodes(){
 const list=$("#adminEpisodeRows"),status=$("#adminEpisodeStatus");if(!list)return;list.textContent="Loading episodes…";
 try{
  const {data,error}=await supabaseClient.from("anime_episodes").select("id,anime_id,episode_number,episode_title,watch_url,download_url,source").order("anime_id",{ascending:true}).order("episode_number",{ascending:true}).limit(500);if(error)throw error;
  const titles=await catalogueByIds((data||[]).map(x=>x.anime_id)),byId=new Map(titles.map(x=>[Number(x.id),x]));list.replaceChildren();
  for(const ep of data||[]){
   const row=document.createElement("article");row.className="admin-episode-row";const info=document.createElement("div");info.className="admin-episode-info";const title=document.createElement("strong");title.textContent=byId.get(Number(ep.anime_id))?.title||"Anime #"+ep.anime_id;const meta=document.createElement("span");meta.textContent="Episode "+ep.episode_number+(ep.episode_title?" · "+ep.episode_title:"");const url=document.createElement("small");url.textContent=ep.watch_url||"No watch URL";info.append(title,meta,url);
   const actions=document.createElement("div");actions.className="admin-row-actions";const edit=document.createElement("button");edit.type="button";edit.textContent="Edit";edit.addEventListener("click",()=>fillEpisodeForm(ep));const remove=document.createElement("button");remove.type="button";remove.className="danger";remove.textContent="Remove";remove.addEventListener("click",async()=>{if(!confirm("Remove episode "+ep.episode_number+"?"))return;remove.disabled=true;const result=await supabaseClient.from("anime_episodes").delete().eq("id",ep.id);if(result.error){alert(result.error.message);remove.disabled=false;return}await loadAdminEpisodes();await refreshAdminDashboard()});actions.append(edit,remove);row.append(info,actions);list.append(row);
  }
  if(!data?.length)list.textContent="No episodes added yet.";status.textContent=(data||[]).length+" episode records loaded (maximum 500 shown).";
 }catch(error){console.error(error);list.textContent="Could not load episode records.";status.textContent=error.message}
}
function fillEpisodeForm(ep){
 $("#adminEpisodeId").value=ep.id;$("#adminAnimeId").value=ep.anime_id;$("#adminEpisodeNumber").value=ep.episode_number;$("#adminEpisodeTitle").value=ep.episode_title||"";$("#adminWatchUrl").value=ep.watch_url||"";$("#adminDownloadUrl").value=ep.download_url||"";$("#adminEpisodeFormHeading").textContent="Edit episode";$("#adminEpisodeSubmit").textContent="Save changes";$("#adminEpisodeCancel").hidden=false;document.querySelector("#adminEpisodeForm").scrollIntoView({behavior:"smooth",block:"center"});
}
async function loadAdminPins(){
 const list=$("#adminPinnedRows");if(!list)return;list.textContent="Loading featured anime…";
 try{
  const {data,error}=await supabaseClient.from("pinned_anime").select("id,external_id,title,poster_url,pinned_at").eq("source","AniList").order("pinned_at",{ascending:false});if(error)throw error;list.replaceChildren();
  for(const item of data||[]){const row=document.createElement("div");row.className="admin-pin-row";const img=document.createElement("img");img.src=item.poster_url||"";img.alt="";const title=document.createElement("strong");title.textContent=item.title;const remove=document.createElement("button");remove.type="button";remove.className="danger";remove.textContent="Unfeature";remove.addEventListener("click",async()=>{if(!confirm("Remove "+item.title+" from featured anime?"))return;remove.disabled=true;const result=await supabaseClient.from("pinned_anime").delete().eq("id",item.id);if(result.error){alert(result.error.message);remove.disabled=false;return}await loadAdminPins();await refreshAdminDashboard()});row.append(img,title,remove);list.append(row)}
  if(!data?.length)list.textContent="No featured anime yet.";
 }catch(error){console.error(error);list.textContent="Could not load featured anime: "+error.message}
}
function bindAdminControls(){
 if($("#adminEpisodeForm")?.dataset.bound)return;
 const form=$("#adminEpisodeForm");if(!form)return;form.dataset.bound="true";
 $("#adminTabNav").addEventListener("click",event=>{const button=event.target.closest("[data-admin-tab]");if(!button)return;document.querySelectorAll("[data-admin-tab]").forEach(x=>x.classList.toggle("active",x===button));document.querySelectorAll("[data-admin-view]").forEach(x=>x.hidden=x.dataset.adminView!==button.dataset.adminTab);if(button.dataset.adminTab==="episodes")loadAdminEpisodes();if(button.dataset.adminTab==="featured")loadAdminPins()});
 $("#adminEpisodeCancel").addEventListener("click",()=>{form.reset();$("#adminEpisodeId").value="";$("#adminEpisodeFormHeading").textContent="Add an episode";$("#adminEpisodeSubmit").textContent="Add episode";$("#adminEpisodeCancel").hidden=true});
 form.addEventListener("submit",async event=>{event.preventDefault();const id=$("#adminEpisodeId").value,animeId=Number($("#adminAnimeId").value),number=Number($("#adminEpisodeNumber").value),watch=$("#adminWatchUrl").value.trim(),download=$("#adminDownloadUrl").value.trim(),status=$("#adminEpisodeStatus");if(!Number.isInteger(animeId)||animeId<1||!Number.isInteger(number)||number<1){status.textContent="Enter a valid AniList anime ID and episode number.";return}if(!watch&&!download){status.textContent="Add a watch URL or download URL.";return}if((watch&&!safeHttps(watch))||(download&&!safeHttps(download))){status.textContent="Only valid HTTPS URLs are accepted.";return}
  const button=$("#adminEpisodeSubmit");button.disabled=true;status.textContent="Saving episode…";const values={anime_id:animeId,source:"AniList",tmdb_id:null,media_type:null,episode_number:number,episode_title:$("#adminEpisodeTitle").value.trim()||null,watch_url:watch||null,download_url:download||null};
  try{const result=id?await supabaseClient.from("anime_episodes").update(values).eq("id",Number(id)):await supabaseClient.from("anime_episodes").insert(values);if(result.error)throw result.error;form.reset();$("#adminEpisodeId").value="";$("#adminEpisodeFormHeading").textContent="Add an episode";button.textContent="Add episode";$("#adminEpisodeCancel").hidden=true;status.textContent=id?"Episode updated.":"Episode added.";await loadAdminEpisodes();await refreshAdminDashboard()}catch(error){status.textContent="Could not save episode: "+error.message}finally{button.disabled=false}
 });
 $("#adminEpisodeSearch").addEventListener("input",()=>{const q=$("#adminEpisodeSearch").value.trim().toLowerCase();document.querySelectorAll(".admin-episode-row").forEach(row=>row.hidden=!row.textContent.toLowerCase().includes(q))});
 $("#adminAnimeSearch").addEventListener("input",()=>{clearTimeout(window.adminAnimeSearchTimer);const q=$("#adminAnimeSearch").value.trim(),results=$("#adminAnimeResults");if(q.length<2){results.replaceChildren();return}window.adminAnimeSearchTimer=setTimeout(async()=>{results.textContent="Searching AniList…";try{const found=await catalogue({search:q});results.replaceChildren();for(const anime of found.slice(0,8)){const b=document.createElement("button");b.type="button";b.className="admin-search-result";const img=document.createElement("img");img.src=anime.image;img.alt="";const name=document.createElement("span");name.textContent=anime.title+" · ID "+anime.id;b.append(img,name);b.addEventListener("click",async()=>{b.disabled=true;const result=await supabaseClient.from("pinned_anime").insert({source:"AniList",external_id:anime.id,media_type:"ANIME",title:anime.title,poster_url:anime.image});if(result.error){alert(result.error.message);b.disabled=false;return}$("#adminAnimeSearch").value="";results.replaceChildren();await loadAdminPins();await refreshAdminDashboard()});results.append(b)}if(!found.length)results.textContent="No anime matched."}catch(error){results.textContent="Search failed: "+error.message}},450)});
}

async function initialiseAccount(){const message=$("#accountMessage"),login=$("#accountLoginForm"),signup=$("#accountSignupForm"),signout=$("#accountSignOut");if(!message)return;if(!supabaseClient){message.textContent="Account service is unavailable. Please refresh and try again.";return}const show=user=>{$("#accountForms").hidden=!!user;$("#accountSignedIn").hidden=!user;$("#accountEmail").textContent=user?.email||"";const adminLink=$("#accountAdminLink");if(adminLink){adminLink.hidden=true;if(user)supabaseClient.rpc("is_novocain_admin").then(({data})=>{adminLink.hidden=data!==true}).catch(()=>{adminLink.hidden=true})}};try{const {data,error}=await supabaseClient.auth.getSession();if(error)throw error;show(data.session?.user||null)}catch(error){message.textContent=error.message}supabaseClient.auth.onAuthStateChange((_event,session)=>show(session?.user||null));signup?.addEventListener("submit",async e=>{e.preventDefault();const name=$("#signupName").value.trim(),email=$("#signupEmail").value.trim(),password=$("#signupPassword").value,confirm=$("#signupConfirm").value;if(password.length<8){message.textContent="Use a password with at least 8 characters.";return}if(password!==confirm){message.textContent="Your passwords do not match.";return}const button=signup.querySelector('button[type="submit"]');button.disabled=true;message.textContent="Creating your account…";try{const {data,error}=await supabaseClient.auth.signUp({email,password,options:{data:{username:name}}});if(error)throw error;message.textContent=data.session?"Your account is ready.":"Account created. Check your email for the confirmation link.";signup.reset()}catch(error){message.textContent=error.message}finally{button.disabled=false}});login?.addEventListener("submit",async e=>{e.preventDefault();const button=login.querySelector('button[type="submit"]');button.disabled=true;message.textContent="Signing in…";try{const {error}=await supabaseClient.auth.signInWithPassword({email:$("#loginEmail").value.trim(),password:$("#loginPassword").value});if(error)throw error;login.reset();message.textContent="You are signed in."}catch(error){message.textContent=error.message}finally{button.disabled=false}});signout?.addEventListener("click",async()=>{signout.disabled=true;try{const {error}=await supabaseClient.auth.signOut();if(error)throw error;message.textContent="You have signed out."}catch(error){message.textContent=error.message}finally{signout.disabled=false}})}
async function loadAnimeDetail(){const root=$("#animeDetail");if(!root)return;const id=Number(new URLSearchParams(location.search).get("id"));if(!Number.isInteger(id)||id<=0){root.innerHTML='<div class="detail-state detail-error">This anime link is invalid. Return to Discover and choose a title.</div>';return}
 const query=`query($id:Int){Media(id:$id,type:ANIME){id title{english romaji native} coverImage{large extraLarge} bannerImage averageScore seasonYear format description(asHtml:false) genres episodes status studios(isMain:true){nodes{name}} externalLinks{site url}}}`;
 const renderDetail=a=>{if(!a?.id)throw new Error("Anime not found");document.title=a.title+" | NOVOCAIN";const hero=a.banner||a.image;root.innerHTML=`<section class="detail-hero" style="background-image:url('${esc(hero)}')"><div class="detail-hero-copy"><span class="eyebrow">ANIME DETAILS</span><h1>${esc(a.title)}</h1><div class="detail-meta"><span>${a.score?a.score+"% score":"Not rated"}</span><span>${esc(a.year||"Year unknown")}</span><span>${esc(a.format)}</span><span>${esc(a.status)}</span></div><div class="detail-actions"><button type="button" data-save="${a.id}">＋ Add to My List</button><button type="button" class="secondary" data-mark="${a.id}">Mark as watched</button><a class="secondary" href="./discover.html">Back to Discover</a></div></div></section><div class="detail-layout"><div><section class="detail-section"><h2>Synopsis</h2><p class="detail-copy">${esc(a.description||"Synopsis not available.")}</p></section><section class="detail-section"><h2>Genres</h2><div class="detail-tags">${a.genres?.length?a.genres.map(g=>"<span>"+esc(g)+"</span>").join(""):"<span>Not listed</span>"}</div></section><section class="detail-section" id="animeSourcePanel"><h2>Find Episodes</h2><p class="detail-copy">Search YouTube for videos matching this anime, then play a selected result inside NOVOCAIN.</p><button type="button" id="findEpisodesButton" class="source-lookup-button">Find Episodes</button><p id="sourceLookupStatus" class="source-status" role="status" aria-live="polite"></p><div id="sourceYoutubeResults" class="source-video-results"></div><div id="sourceYoutubePlayer" class="source-youtube-player"></div><p class="source-disclaimer">Results may include trailers, clips, fan uploads or unrelated videos. A matching title or channel name does not verify that a video is a full episode or that distribution rights have been granted. YouTube playback restrictions and ads still apply.</p></section><section class="detail-section episode-generator-panel"><div class="episode-generator-intro"><span class="section-kicker">AUTOMATIC EPISODE BUILDER</span><h2>Episode generator</h2><p class="detail-copy">Build a numbered episode list instantly from AniList, then search for a source episode by episode.</p></div><button type="button" id="episodeGeneratorButton" class="source-lookup-button">Generate episode list</button><p id="episodeGeneratorStatus" class="source-status" role="status" aria-live="polite">Ready to generate the episode list.</p><div id="generatedEpisodeList" class="generated-episode-list"></div></section><section class="detail-section"><h2>Episodes & watching</h2><p class="detail-copy">${a.episodes?esc(a.episodes)+" episodes listed by AniList.":"Episode count not listed."}</p><div id="detailEpisodeList" class="detail-episode-list">Loading episodes…</div><p id="detailNowPlaying" class="detail-copy"></p><video id="detailVideo" controls playsinline preload="none" hidden></video><div class="episode-player-controls" id="episodePlayerControls"><button type="button" id="previousEpisodeButton" disabled>← Previous episode</button><span id="detailEpisodePosition">Choose an episode</span><button type="button" id="nextEpisodeButton" disabled>Next episode →</button></div></section></div><aside class="detail-aside"><img class="detail-poster" src="${esc(a.image)}" alt="${esc(a.title)} poster"><section class="detail-section"><h2>Information</h2><p>Format: ${esc(a.format||"Unknown")}</p><p>Year: ${esc(a.year||"Unknown")}</p><p>Status: ${esc(a.status||"Unknown")}</p><p>Episodes: ${a.episodes??"Unknown"}</p><p>Studio: ${esc(a.studios?.join(", ")||"Not listed")}</p></section></aside></div>`;renderSourceLookup(a);renderEpisodeGenerator(a);loadDetailEpisodes(a.id)};
 const cached=cachedDetail(id);if(cached){try{renderDetail(cached);return}catch(error){console.warn("Cached anime details were invalid",error)}}
 root.innerHTML='<div class="detail-state">Loading anime details…</div>';
 try{const data=await request(query,{id});const a=normalize(data.Media||{});rememberDetails([a]);renderDetail(a)}catch(error){console.error(error);root.innerHTML='<div class="detail-state detail-error">We could not load this anime. Please return to Discover and try again.</div>'}
}
document.addEventListener("click",event=>{const saveButton=event.target.closest("[data-save]");if(saveButton){event.stopPropagation();const ids=read("novo-list"),id=Number(saveButton.dataset.save);if(!ids.includes(id))ids.push(id);save("novo-list",ids);saveButton.textContent="✓ Saved to My List";syncLibrary().catch(error=>console.warn("Could not sync My List yet",error));return}const watched=event.target.closest("[data-mark]");if(watched){event.stopPropagation();const ids=read("novo-history"),id=Number(watched.dataset.mark);if(!ids.includes(id))ids.unshift(id);save("novo-history",ids.slice(0,100));watched.textContent="✓ Added to History";syncLibrary().catch(error=>console.warn("Could not sync History yet",error));return}const cardEl=event.target.closest("[data-id]");if(cardEl)goToAnime(cardEl.dataset.id)});
document.addEventListener("keydown",event=>{const cardEl=event.target.closest?.("[data-id]");if(cardEl&&(event.key==="Enter"||event.key===" ")){event.preventDefault();goToAnime(cardEl.dataset.id)}});
document.addEventListener("error",event=>{if(event.target.matches?.(".poster-wrap img,.detail-poster")){const img=event.target;img.hidden=true;const fallback=document.createElement("div");fallback.className="poster-fallback";fallback.textContent=(img.alt||"Anime artwork").replace(/ poster$/,"")+" · artwork unavailable";img.parentElement.append(fallback)}},true);
document.addEventListener("DOMContentLoaded",()=>{const search=$("#searchInput");search?.addEventListener("input",event=>{clearTimeout(timer);searchAbort?.abort();const value=event.target.value.trim();timer=setTimeout(async()=>{const grid=$("#pageAnimeGrid");if(!grid)return;grid.innerHTML='<p class="loading-card">Searching anime…</p>';searchAbort=new AbortController();try{const variables={search:value,sort:["POPULARITY_DESC"]};const data=await request(CARD_QUERY,variables,searchAbort.signal);render(grid,(data.Page?.media||[]).map(normalize))}catch(error){if(error.name!=="AbortError"){console.error(error);grid.innerHTML='<p class="loading-card">Search failed. Please try again.</p>'}}},350)});
 if($("#adminPanel"))loadAdminPanel();else if($("#watchPage"))loadWatchPage();else if($("#animeDetail"))loadAnimeDetail();else if($("#accountPanel"))initialiseAccount();else if($("#pageAnimeGrid")?.dataset.page==="home")loadHome();else loadGrid();
});
