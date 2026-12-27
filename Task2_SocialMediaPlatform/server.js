require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const cookieParser = require("cookie-parser");

const { Schema, model } = mongoose;
const ref = { type: Schema.Types.ObjectId, ref: "User" };

const User = model("User", new Schema({
  username: { type: String, required: true, unique: true, lowercase: true, trim: true, match: /^[a-z0-9_]{3,20}$/ },
  password: { type: String, required: true },
  bio: { type: String, default: "", maxlength: 160 },
  followers: [ref],
  following: [ref],
}));

const Post = model("Post", new Schema({
  author: ref,
  text: { type: String, required: true, trim: true, maxlength: 500 },
  likes: [ref],
  comments: [{ author: ref, text: { type: String, required: true, trim: true, maxlength: 300 } }],
}, { timestamps: true }));

const app = express();
app.use(express.json(), cookieParser(), express.static("public"));

const wrap = (fn) => (req, res, next) => fn(req, res).catch(next);
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };

const auth = (req, res, next) => {
  try {
    req.userId = jwt.verify(req.cookies.token, process.env.JWT_SECRET).id;
    next();
  } catch {
    res.status(401).json({ message: "Please log in" });
  }
};

const login = (res, user) => {
  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "7d" });
  res.cookie("token", token, { httpOnly: true, sameSite: "strict", maxAge: 7 * 864e5 });
  res.json({ username: user.username });
};

app.post("/api/register", wrap(async (req, res) => {
  const username = String(req.body.username || "").toLowerCase().trim();
  const password = String(req.body.password || "");
  if (password.length < 6) fail(400, "Password must be at least 6 characters");
  if (await User.exists({ username })) fail(400, "Username already taken");
  login(res, await User.create({ username, password: await bcrypt.hash(password, 10) }));
}));

app.post("/api/login", wrap(async (req, res) => {
  const user = await User.findOne({ username: String(req.body.username || "").toLowerCase().trim() });
  if (!user || !(await bcrypt.compare(String(req.body.password || ""), user.password))) fail(400, "Wrong username or password");
  login(res, user);
}));

app.post("/api/logout", (req, res) => res.clearCookie("token").json({}));

const findPosts = (filter) => Post.find(filter).sort({ createdAt: -1 }).limit(50)
  .populate("author comments.author", "username");

app.get("/api/me", auth, wrap(async (req, res) => {
  const user = await User.findById(req.userId).select("username");
  if (!user) fail(401, "Please log in");
  res.json(user);
}));

app.put("/api/me", auth, wrap(async (req, res) => {
  await User.findByIdAndUpdate(req.userId, { bio: String(req.body.bio || "").slice(0, 160) });
  res.json({});
}));

app.get("/api/posts", auth, wrap(async (req, res) => {
  let filter = {};
  if (req.query.feed === "following") {
    const me = await User.findById(req.userId);
    filter = { author: { $in: [...me.following, me._id] } };
  }
  res.json(await findPosts(filter));
}));

app.post("/api/posts", auth, wrap(async (req, res) => {
  await Post.create({ author: req.userId, text: String(req.body.text || "") });
  res.json({});
}));

app.delete("/api/posts/:id", auth, wrap(async (req, res) => {
  const done = await Post.findOneAndDelete({ _id: req.params.id, author: req.userId });
  if (!done) fail(403, "You can delete only your own posts");
  res.json({});
}));

app.post("/api/posts/:id/like", auth, wrap(async (req, res) => {
  const post = await Post.findById(req.params.id);
  if (!post) fail(404, "Post not found");
  const liked = post.likes.some((id) => id.equals(req.userId));
  await post.updateOne(liked ? { $pull: { likes: req.userId } } : { $addToSet: { likes: req.userId } });
  res.json({});
}));

app.post("/api/posts/:id/comments", auth, wrap(async (req, res) => {
  const post = await Post.findById(req.params.id);
  if (!post) fail(404, "Post not found");
  post.comments.push({ author: req.userId, text: String(req.body.text || "") });
  await post.save();
  res.json({});
}));

app.get("/api/users/:username", auth, wrap(async (req, res) => {
  const user = await User.findOne({ username: req.params.username });
  if (!user) fail(404, "User not found");
  res.json({
    username: user.username,
    bio: user.bio,
    followers: user.followers.length,
    following: user.following.length,
    isMe: user._id.equals(req.userId),
    isFollowing: user.followers.some((id) => id.equals(req.userId)),
    posts: await findPosts({ author: user._id }),
  });
}));

app.post("/api/users/:username/follow", auth, wrap(async (req, res) => {
  const user = await User.findOne({ username: req.params.username });
  if (!user) fail(404, "User not found");
  if (user._id.equals(req.userId)) fail(400, "You cannot follow yourself");
  const op = user.followers.some((id) => id.equals(req.userId)) ? "$pull" : "$addToSet";
  await User.updateOne({ _id: user._id }, { [op]: { followers: req.userId } });
  await User.updateOne({ _id: req.userId }, { [op]: { following: user._id } });
  res.json({});
}));

app.use((err, req, res, next) => {
  const status = err.status || (["ValidationError", "CastError"].includes(err.name) ? 400 : 500);
  res.status(status).json({ message: status === 500 ? "Server error" : err.message });
});

const PORT = process.env.PORT || 3000;
mongoose.connect(process.env.MONGO_URI, { dbName: `minisocial` })
  .then(() => app.listen(PORT, () => console.log(`Running on http://localhost:${PORT}`)))
  .catch((e) => console.error("Database connection failed:", e.message));
