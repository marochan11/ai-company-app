/**
 * AIが作ったHTMLを、隔離した小窓（iframe sandbox="allow-scripts"）で動かす。
 * 小窓は親のページやClaudeに触れられない。エラーだけを postMessage で親に知らせる。
 */
const MARK = 'ai-company';

const CATCH =
  `<script>(function(){function s(m){m.__t="${MARK}";parent.postMessage(m,"*")}` +
  'window.addEventListener("error",function(e){s({type:"error",message:String(e.message)+(e.lineno?"（"+e.lineno+"行目）":"")})});' +
  'window.addEventListener("unhandledrejection",function(e){s({type:"error",message:"Promise: "+String(e.reason)})});' +
  'var ce=console.error;console.error=function(){s({type:"error",message:Array.prototype.map.call(arguments,String).join(" ")});ce.apply(console,arguments)};' +
  'window.addEventListener("load",function(){s({type:"loaded"})})})();<\/script>';

/** エラーを知らせる仕組みを、HTMLの先頭に差し込む */
export function withCatcher(html: string): string {
  return /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, m => m + CATCH) : CATCH + html;
}

export function blobUrl(html: string): string {
  return URL.createObjectURL(new Blob([withCatcher(html)], { type: 'text/html' }));
}

interface FrameMessage { __t?: string; type?: string; message?: string }

/** 小窓のメッセージを受け取る。戻り値で受け取りをやめる。 */
export function listenFrame(frame: HTMLIFrameElement, onMessage: (m: { type: string; message?: string }) => void): () => void {
  const handler = (e: MessageEvent<FrameMessage>) => {
    if (e.source !== frame.contentWindow || e.data?.__t !== MARK || !e.data.type) return;
    onMessage({ type: e.data.type, message: e.data.message });
  };
  window.addEventListener('message', handler);
  return () => window.removeEventListener('message', handler);
}

/**
 * 見えない小窓でHTMLを動かし、出たエラーを返す（QA部の実行チェック）。
 * 読み込み後 settleMs だけ様子を見る。読み込みが終わらなければ timeoutMs で打ち切る。
 */
export function runHtml(html: string, settleMs = 1500, timeoutMs = 6000): Promise<string[]> {
  return new Promise(resolve => {
    const frame = document.createElement('iframe');
    frame.setAttribute('sandbox', 'allow-scripts');
    frame.setAttribute('aria-hidden', 'true');
    frame.style.cssText = 'position:fixed;left:-9999px;top:0;width:400px;height:300px;border:0;';
    const errors = new Set<string>();
    const url = blobUrl(html);
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      stop();
      frame.remove();
      URL.revokeObjectURL(url);
      resolve([...errors]);
    };
    const stop = listenFrame(frame, m => {
      if (m.type === 'error' && m.message) errors.add(m.message);
      if (m.type === 'loaded') setTimeout(finish, settleMs);
    });
    setTimeout(() => {
      if (!finished) errors.add('ページの読み込みが終わりませんでした（無限ループの可能性があります）');
      finish();
    }, timeoutMs);
    document.body.append(frame);
    frame.src = url;
  });
}
