const app = document.getElementById("app");
const nav = document.getElementById("nav");
let me = null;

// Builds elements with textContent, so user input is never run as HTML
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

async function api(url, method = "GET", body) {
  const res = await fetch("/api" + url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message);
  return data;
}

const run = (fn) => async () => {
  try { await fn(); await render(); } catch (e) { alert(e.message); }
};
const button = (label, fn) => el("button", { textContent: label, onclick: run(fn) });
const userLink = (u) => el("a", { href: "#" + u.username, textContent: "@" + u.username });

function authView() {
  const name = el("input", { placeholder: "Username (letters, numbers, _)" });
  const pass = el("input", { placeholder: "Password (min 6)", type: "password" });
  const send = (path) => async () => {
    me = await api(path, "POST", { username: name.value, password: pass.value });
  };
  return el("div", { className: "card" }, el("h2", { textContent: "Welcome" }),
    name, pass, button("Log in", send("/login")), button("Sign up", send("/register")));
}

function postCard(p) {
  const comment = el("input", { placeholder: "Write a comment" });
  const card = el("div", { className: "card" },
    userLink(p.author),
    el("small", { textContent: "  " + new Date(p.createdAt).toLocaleString() }),
    el("p", { textContent: p.text }),
    button(`♥ ${p.likes.length}`, () => api(`/posts/${p._id}/like`, "POST")));
  if (p.author.username === me.username) {
    card.append(button("Delete", () => api(`/posts/${p._id}`, "DELETE")));
  }
  p.comments.forEach((c) => card.append(el("div", {}, userLink(c.author), " " + c.text)));
  card.append(comment, button("Comment", () => api(`/posts/${p._id}/comments`, "POST", { text: comment.value })));
  return card;
}

async function feedView() {
  const following = location.hash === "#/following";
  const text = el("textarea", { placeholder: "What's on your mind?", maxLength: 500 });
  const posts = await api("/posts" + (following ? "?feed=following" : ""));
  return [
    el("div", { className: "card" }, text, button("Post", () => api("/posts", "POST", { text: text.value }))),
    ...posts.map(postCard),
  ];
}

async function profileView(username) {
  const u = await api("/users/" + encodeURIComponent(username));
  const card = el("div", { className: "card" },
    el("h2", { textContent: "@" + u.username }),
    el("p", { textContent: u.bio || "No bio yet" }),
    el("small", { textContent: `${u.followers} followers · ${u.following} following` }),
    el("br"));
  if (u.isMe) {
    const bio = el("input", { value: u.bio, maxLength: 160, placeholder: "Your bio" });
    card.append(bio, button("Save bio", () => api("/me", "PUT", { bio: bio.value })));
  } else {
    card.append(button(u.isFollowing ? "Unfollow" : "Follow", () => api(`/users/${u.username}/follow`, "POST")));
  }
  return [card, ...u.posts.map(postCard)];
}

async function render() {
  if (!me) {
    nav.replaceChildren();
    return app.replaceChildren(authView());
  }
  nav.replaceChildren(
    el("a", { href: "#", textContent: "All posts" }),
    el("a", { href: "#/following", textContent: "Following" }),
    el("a", { href: "#" + me.username, textContent: "Profile" }),
    button("Logout", async () => { await api("/logout", "POST"); me = null; }));
  const hash = location.hash.slice(1);
  try {
    app.replaceChildren(...(hash && hash !== "/following" ? await profileView(hash) : await feedView()));
  } catch (e) {
    app.replaceChildren(el("p", { textContent: e.message }));
  }
}

window.onhashchange = render;
api("/me").then((u) => (me = u)).catch(() => {}).finally(render);
