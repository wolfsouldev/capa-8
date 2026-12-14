<script lang="ts">
  import { onMount } from 'svelte';
  import { store, xpOf, rankOf, streakOf, RANKS, BADGES, stateOf, pctOf, XP } from '../progress/store.svelte';
  import { MODULES, LEVELS, levelOf } from '../data/curriculum';
  import BadgeIcon from './BadgeIcon.svelte';
  import GitHubMark from './GitHubMark.svelte';
  import { sync } from '../progress/sync.svelte';
  import CardStudio from '../card/CardStudio.svelte';

  let { totals }: { totals: Record<string, { concepts: number; lessons: number; challenges: number }> } = $props();
  const LOGIN_MSG: Record<string, string> = {
    error: 'No se pudo iniciar sesión con GitHub. Inténtalo de nuevo.',
    cancelado: 'Cancelaste el inicio de sesión con GitHub.',
    off: 'Iniciar sesión no está disponible ahora mismo.',
  };
  let loginHref = $state('/api/auth/login/');
  onMount(() => {
    store.init();
    sync.start();
    loginHref = sync.loginHref();
    // mensajes de vuelta del login (?cuenta=error|cancelado|off)
    const u = new URL(location.href);
    const why = u.searchParams.get('cuenta');
    if (why) {
      msg = LOGIN_MSG[why] ?? '';
      u.searchParams.delete('cuenta');
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    }
  });
  const avatar = $derived(sync.user?.avatar ? `${sync.user.avatar}${sync.user.avatar.includes('?') ? '&' : '?'}s=112` : null);
  const savedAt = $derived(sync.at ? new Date(sync.at).toLocaleString('es', { dateStyle: 'short', timeStyle: 'short' }) : '');
  const xp = $derived(xpOf(store.p));
  const rank = $derived(rankOf(xp));
  const streak = $derived(streakOf(store.p));
  const touched = $derived(MODULES.filter((m) => m.ready || store.p.modules[m.id]?.validated).filter((m) => store.p.modules[m.id]));
  const nB = $derived(Object.keys(store.p.badges).length);
  let msg = $state('');
  let confirmWipe = $state(false);
  let file: HTMLInputElement;

  function exportP() {
    const blob = new Blob([JSON.stringify(store.exportAll(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `capa8-progreso-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    msg = 'Progreso exportado.';
  }
  async function importP(e: Event) {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (!f) return;
    try {
      store.importAll(JSON.parse(await f.text()));
      msg = 'Progreso importado.';
    } catch (err) {
      msg = (err as Error).message || 'No se pudo leer el archivo.';
    }
    (e.target as HTMLInputElement).value = '';
  }
  async function wipe() {
    confirmWipe = false;
    msg = (await sync.wipe()) ? 'Progreso borrado.' : '';
  }
  async function logout() {
    msg = (await sync.logout()) ? 'Sesión cerrada. Tu progreso sigue guardado en tu cuenta.' : '';
  }
  const days = $derived.by(() => {
    const set = new Set(store.p.days);
    const out: { d: string; on: boolean }[] = [];
    const t = new Date();
    for (let i = 27; i >= 0; i--) {
      const x = new Date(t);
      x.setDate(t.getDate() - i);
      const k = x.toISOString().slice(0, 10);
      out.push({ d: k, on: set.has(k) });
    }
    return out;
  });
</script>

<div class="top">
  <section class="card rk">
    <div class="ring" style="--p:{rank.pct * 100}%"><b>{rank.i + 1}</b></div>
    <div>
      <h2>{rank.name}, {rank.sub.toLowerCase()}</h2>
      <p class="xp" data-xp={xp}><b>{xp}</b> XP{#if rank.next}. Te faltan {rank.next.xp - xp} para {rank.next.name}.{/if}</p>
    </div>
  </section>
  <section class="card st">
    <h2>{streak} {streak === 1 ? 'día' : 'días'} de racha</h2>
    <div class="cal">{#each days as d}<i class:on={d.on} title={d.d}></i>{/each}</div>
  </section>
  <section class="card st">
    {#if store.p.placement}
      <h2>{store.p.placement.level === 'fin' ? 'Todo el temario' : 'Nivel ' + levelOf(store.p.placement.level).name.toLowerCase()}</h2>
      <p class="mut">Según la prueba de ubicación ({Math.round(store.p.placement.score * 100)} % de aciertos).</p>
    {:else}
      <h2>Sin ubicar</h2><a href="/ubicacion/">Hacer la prueba de ubicación</a>
    {/if}
  </section>
</div>

<h3>Escalera de rangos</h3>
<ol class="ladder">
  {#each RANKS as r, i}
    <li class:on={i <= rank.i} class:cur={i === rank.i}><b>{r.name}</b><small>{r.sub}</small><span>{r.xp} XP</span></li>
  {/each}
</ol>
<p class="mut small">Cómo se gana XP: {XP.concept} por concepto leído, {XP.lesson} por lección, {XP.challenge} por reto (+{XP.star} por cada estrella extra), {XP.quiz} por test aprobado y {XP.exam} por examen de nivel.</p>

<h3>Insignias <small>{nB}/{Object.keys(BADGES).length}</small></h3>
<div class="badges">
  {#each Object.entries(BADGES) as [k, b]}
    <div class="bd" class:got={store.p.badges[k]} data-badge={k}>
      <span class="ic"><BadgeIcon id={k} /></span><b>{b.name}</b><small>{b.desc}</small>
    </div>
  {/each}
</div>

<h3>Módulos</h3>
{#if touched.length}
  <div class="mods">
    {#each touched as m}
      {@const s = stateOf(store.p, m.id)}
      {@const x = store.p.modules[m.id]}
      <a class="md lv-{m.level}" href={`/m/${m.id}/`}>
        <span class="n">{m.n}</span>
        <b>{m.title}</b>
        <span class="bar"><i style="width:{m.ready ? pctOf(store.p, m.id, totals[m.id] ?? { concepts: 0, lessons: 0, challenges: 0 }) * 100 : 100}%"></i></span>
        <small>{s}{x?.quiz ? ` · test ${Math.round(x.quiz.best * 100)} %` : ''}</small>
      </a>
    {/each}
  </div>
{:else}
  <p class="mut">Todavía no has empezado ningún módulo. <a href="/m/que-es-una-red/">Empieza por el 1</a>.</p>
{/if}

<h3>Exámenes y certificados</h3>
<div class="ex">
  {#each LEVELS as l}
    {@const e = store.p.exams[l.id]}
    <div class="lv-{l.id}"><b>{l.name}</b>{#if e?.passed}<a href={`/certificado/${l.id}/`}>Certificado con {Math.round(e.score * 100)} %</a>{:else if e}<span>{Math.round(e.score * 100)} %, sin aprobar</span>{:else}<a href={`/examen/${l.id}/`}>Examen</a>{/if}</div>
  {/each}
</div>

<h3>Tus datos</h3>
{#if sync.status === 'in' && sync.user}
  <div class="acct" data-acct="in">
    {#if avatar}<img src={avatar} alt="" width="56" height="56" />{:else}<span class="av"><GitHubMark size={26} /></span>{/if}
    <div class="who">
      <b>{sync.user.name ?? sync.user.login}</b> <small>@{sync.user.login}</small>
      <p>Tu progreso se guarda en tu cuenta de GitHub: entra en otro ordenador o en el móvil y sigue donde lo dejaste. <span class="st">{sync.busy ? 'Guardando…' : savedAt ? `Última copia: ${savedAt}.` : ''}</span></p>
    </div>
    <button class="btn ghost sm" onclick={logout} disabled={sync.busy} data-logout>Cerrar sesión</button>
  </div>
  <p class="mut small">Al cerrar sesión se borra el progreso de este navegador (útil en ordenadores compartidos); sigue guardado en tu cuenta.</p>
{:else if sync.status === 'anon'}
  <div class="acct" data-acct="anon">
    <span class="av"><GitHubMark size={26} /></span>
    <div class="who">
      <b>Guarda tu progreso en tu cuenta</b>
      <p>Ahora solo está en este navegador. Entra con GitHub para no perderlo y seguir desde otro ordenador o el móvil. Solo se lee tu perfil público.</p>
    </div>
    <a class="btn pri" href={loginHref} data-login><GitHubMark size={18} /> Entrar con GitHub</a>
  </div>
{/if}
{#if sync.error}<p class="warn" role="alert">{sync.error}</p>{/if}
<p class="mut">{sync.status === 'in' ? 'También puedes exportar' : sync.status === 'anon' ? 'O exporta' : 'Todo se guarda solo en este navegador. Exporta'} un archivo para pasarlo a otro ordenador o como copia de seguridad.</p>
<div class="data">
  <button class="btn" onclick={exportP} data-export>Exportar progreso</button>
  <button class="btn" onclick={() => file.click()}>Importar progreso</button>
  <input type="file" accept="application/json,.json" bind:this={file} onchange={importP} hidden data-import />
  {#if confirmWipe}
    <span class="warn">{sync.status === 'in' ? '¿Seguro? Se borra todo, también en tu cuenta.' : '¿Seguro? Se borra todo.'}</span><button class="btn sm" onclick={wipe} data-wipe-yes>Sí, borrar</button><button class="btn sm ghost" onclick={() => (confirmWipe = false)}>Cancelar</button>
  {:else}
    <button class="btn ghost" onclick={() => (confirmWipe = true)} data-wipe>Borrar todo</button>
  {/if}
  {#if msg}<span class="msg" role="status">{msg}</span>{/if}
</div>

<style>
  .top { display: grid; grid-template-columns: 1.4fr 1fr 0.8fr; gap: 16px; }
  .card { background: var(--sheet); border: 1.5px solid var(--line); border-radius: 12px; padding: 16px 20px; }
  .rk { display: flex; gap: 16px; align-items: center; border: 2px solid var(--ink); box-shadow: 0 4px 0 var(--ink); }
  .ring { width: 92px; height: 92px; border-radius: 50%; flex: none; display: grid; place-items: center; background: conic-gradient(var(--l8) var(--p), var(--paper-2) 0); }
  .ring b { width: 70px; height: 70px; border-radius: 50%; background: var(--sheet); display: grid; place-items: center; font-family: var(--fd); font-size: 34px; }
  h2 { font-size: 28px; margin: 2px 0; overflow-wrap: break-word; min-width: 0; }
  h2 small { font-size: 16px; color: var(--mute); font-weight: 500; }
  .xp b { font-family: var(--fd); font-size: 22px; }
  .cal { display: grid; grid-template-columns: repeat(14, 1fr); gap: 4px; margin-top: 8px; }
  .cal i { aspect-ratio: 1; border-radius: 3px; background: var(--paper-2); }
  .cal i.on { background: var(--l2); }
  h3 { font-size: 22px; margin: 32px 0 12px; }
  h3 small { font-family: var(--fm); font-size: 13px; color: var(--mute); }
  .ladder { list-style: none; padding: 0; display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: 8px; }
  .ladder li { padding: 8px 8px; border-radius: 10px; background: var(--paper-2); display: flex; flex-direction: column; font-size: 13px; }
  .ladder li b { font-family: var(--fd); font-size: 16px; }
  .ladder li span { font-family: var(--fm); font-size: 11px; color: var(--mute); }
  .ladder li.on { background: var(--acc-t); }
  .ladder li.cur { background: var(--ink); color: var(--paper); }
  .ladder li.cur span { color: var(--l2); }
  .small { font-size: 13.5px; }
  .badges { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 8px; }
  .bd { display: flex; flex-direction: column; gap: 2px; padding: 12px; border-radius: 12px; border: 1.5px dashed var(--line-2); opacity: 0.5; filter: grayscale(1); }
  .bd.got { opacity: 1; filter: none; border-style: solid; border-color: var(--l2); background: var(--key-t); }
  .bd .ic { font-size: 28px; }
  .bd b { font-family: var(--fd); }
  .bd small { font-size: 13px; color: var(--ink-2); }
  .mods { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 8px; }
  .md { display: grid; grid-template-columns: auto 1fr; gap: 4px 8px; align-items: center; padding: 12px 16px; border-radius: 10px; background: var(--sheet); border: 1.5px solid var(--line); text-decoration: none; color: var(--ink); }
  .md .n { grid-row: span 3; font-family: var(--fd); font-weight: 800; font-size: 26px; color: var(--lv); }
  .md small { font-family: var(--fm); font-size: 11.5px; color: var(--mute); }
  .ex { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .ex div { padding: 12px 16px; border-radius: 10px; background: var(--sheet); border-top: 4px solid var(--lv); display: flex; flex-direction: column; }
  .data { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  .acct { display: flex; align-items: center; gap: 16px; padding: 16px 20px; border-radius: 12px; background: var(--sheet); border: 1.5px solid var(--line); margin-bottom: 12px; }
  .acct img, .acct .av { width: 56px; height: 56px; border-radius: 50%; flex: none; }
  .acct .av { display: grid; place-items: center; background: var(--paper-2); color: var(--ink); }
  .acct .who { flex: 1; min-width: 0; }
  .acct .who b { font-family: var(--fd); font-size: 18px; }
  .acct .who small { font-family: var(--fm); font-size: 13px; color: var(--mute); }
  .acct .who p { margin: 4px 0 0; font-size: 15px; color: var(--ink-2); }
  .acct .st { font-family: var(--fm); font-size: 12.5px; color: var(--mute); }
  .acct .btn { flex: none; display: inline-flex; align-items: center; gap: 8px; }
  .warn { color: var(--bad); font-weight: 700; }
  .msg { font-family: var(--fm); font-size: 13px; color: var(--ok-ink); }
  @media (max-width: 900px) {
    .top, .ex { grid-template-columns: 1fr; }
    .acct { flex-wrap: wrap; }
    .acct .who { flex-basis: calc(100% - 72px); }
    .ladder { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  }
</style>
