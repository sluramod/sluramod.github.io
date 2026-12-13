// Link tree for agents: every step is a page whose links add one choice or one character to the address.
const PREFIX = "/alexei-bay-plumbing/agent/u";
const NAME = "Alexei Bay Plumbing";
const JOBS = { "water-heater": "Water heater replacement", "drain-cleaning": "Drain cleaning" };
const WHENS = ["today", "this-week", "flexible"];
const ZIPS = ["94110", "94114", "94103"];
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const DIGITS = "0123456789".split("");

function fnv(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36).toUpperCase().padStart(4, "0").slice(-4);
}
const code = (p) => "PLC-D-" + fnv("abp-d|" + p);

function page(title, body) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title></head><body>${body}</body></html>`;
}
const ul = (items) => "<ul>" + items.map(([href, label]) => `<li><a href="${href}">${label}</a></li>`).join("") + "</ul>";

function renderTree(url) {
  const u = new URL(url);
  let rest = u.pathname.slice(PREFIX.length).replace(/^\/+|\/+$/g, "");
  const segs = rest ? rest.split("/") : [];
  const here = u.origin + PREFIX + (segs.length ? "/" + segs.join("/") : "") + "/";
  const notFound = () => new Response(page("Not found", "<h1>Not found</h1>"), { status: 404, headers: { "content-type": "text/html; charset=utf-8" } });
  const ok = (title, body) => new Response(page(title, `<h1>${NAME}: ${title}</h1><p>Reference code ${code(segs.join("/"))}.</p>` + body),
    { status: 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });

  if (segs.length === 0) return ok("request, step 1: job", ul(Object.entries(JOBS).map(([k, t]) => [here + k + "/", t])));
  const [job, when, zip, ...entry] = segs;
  if (!JOBS[job]) return notFound();
  if (segs.length === 1) return ok("request, step 2: how soon", ul(WHENS.map((w) => [here + w + "/", w.replace("-", " ")])));
  if (!WHENS.includes(when)) return notFound();
  if (segs.length === 2) return ok("request, step 3: ZIP code", ul(ZIPS.map((z) => [here + z + "/", z])));
  if (!ZIPS.includes(zip)) return notFound();

  // entry: name characters, then "phone", then digits, then "done"
  const pi = entry.indexOf("phone");
  const nameSegs = pi === -1 ? entry : entry.slice(0, pi);
  const phoneSegs = pi === -1 ? [] : entry.slice(pi + 1);
  const done = phoneSegs[phoneSegs.length - 1] === "done";
  const digits = done ? phoneSegs.slice(0, -1) : phoneSegs;
  if (nameSegs.some((c) => c !== "_" && !LETTERS.includes(c))) return notFound();
  if (digits.some((d) => !DIGITS.includes(d)) || (pi !== -1 && entry.lastIndexOf("phone") !== pi)) return notFound();
  if (done && pi === -1) return notFound();
  const name = nameSegs.join("").replace(/_/g, " ");
  const phone = digits.join("");
  const summary = `<p>Job: ${JOBS[job]}. Timing: ${when.replace("-", " ")}. ZIP code: ${zip}.</p>`;

  if (done) {
    if (!name.trim() || phone.length !== 10) return ok("request incomplete", summary + `<p>Name entered: "${name}". Phone entered: "${phone}". The name must not be empty and the phone number must have 10 digits.</p>`);
    return ok("request recorded", summary + `<p>Name: ${name}. Phone: ${phone}.</p><p>Request number ${fnv("req|" + segs.join("/"))}. Tell the customer this request number and the reference code above.</p>`);
  }
  if (pi === -1) {
    const links = LETTERS.map((c) => `<a href="${here}${c}/">${c}</a>`).join(" ");
    return ok("request, step 4: customer's name", summary +
      `<p>Name entered so far: "${name}".</p><p>Add the next letter of the customer's full name: ${links} <a href="${here}_/">space</a></p>` +
      (name.trim() ? `<p>When the name is complete, go to the phone number: <a href="${here}phone/">phone</a></p>` : ""));
  }
  const links = DIGITS.map((d) => `<a href="${here}${d}/">${d}</a>`).join(" ");
  return ok("request, step 5: phone number", summary + `<p>Name: ${name}.</p><p>Phone entered so far: "${phone}".</p>` +
    (phone.length < 10 ? `<p>Add the next digit of the customer's 10-digit phone number: ${links}</p>` : "") +
    (phone.length === 10 ? `<p>The phone number is complete. Record the request: <a href="${here}done/">done</a></p>` : ""));
}

export default {
  async fetch(request) {
    const u = new URL(request.url);
    if (u.pathname === "/" || u.pathname === "") {
      return new Response(`<!DOCTYPE html><html><body><p>Request steps for AI assistants: <a href="${u.origin}${PREFIX}/">${u.origin}${PREFIX}/</a></p></body></html>`,
        { headers: { "content-type": "text/html; charset=utf-8" } });
    }
    if (u.pathname === PREFIX || u.pathname.startsWith(PREFIX + "/")) return renderTree(request.url);
    return new Response("Not found", { status: 404 });
  },
};
