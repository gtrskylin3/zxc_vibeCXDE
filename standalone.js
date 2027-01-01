import { readFileSync, writeFileSync } from "node:fs";
const data = (path, type) =>
  "data:" + type + ";base64," + readFileSync("dist/" + path).toString("base64");
const read = (path) => readFileSync("dist/" + path, "utf8");
let html = read("index.html"),
  js;
html = html.replace(/<script [^>]+src="\.\/(.*?)"><\/script>/, (_, path) => {
  js = read(path);
  return "";
});
html = html.replace(
  /<link rel="stylesheet" [^>]*href="\.\/(.*?)">/,
  (_, path) =>
    "<style>" +
    read(path).replace(/\.\/([\w.-]+\.woff2)/g, (_, file) =>
      data("assets/" + file, "font/woff2"),
    ) +
    "</style>",
);
if (!js || html.includes('rel="stylesheet"'))
  throw new Error("Missing game script or styles");

function page(assets) {
  return (
    html.replace(
      "</body>",
      () =>
        '<script type="module">window.files=' +
        JSON.stringify(assets) +
        ";\n" +
        js.replaceAll("</script", "<\\/script") +
        "</script></body>",
    ) +
    "\n<!--\n" +
    read("NOTICE.txt") +
    "\n-->"
  );
}

// GitHub Pages serves the repository root. Reuse public/ without duplicating media.
const paths = { model: "./public/pudge_dota_2.glb" };
const embedded = { model: data("pudge_dota_2.glb", "model/gltf-binary") };
for (const name of [
  "hero_die",
  "enemy_die",
  "attack",
  "background_music",
  "ghoul_music",
  "requiem",
  "shadowraze",
  "pudge_voice",
  "end_of_wave",
]) {
  paths[name] = "./public/" + name + ".mp3";
  embedded[name] = data(name + ".mp3", "audio/mpeg");
}
for (const name of [
  "food1",
  "food2",
  "food3",
  "food4",
  "food5",
  "flamethrower_animated",
  "dragon_slayer_bloodstained",
  "ghoul",
  "aghanim",
  "gun",
  "knife",
]) {
  paths[name] = "./public/" + name + ".glb";
  embedded[name] = data(name + ".glb", "model/gltf-binary");
}
writeFileSync("index.html", page(paths));
writeFileSync("dist/Pudge-Raid.html", page(embedded));
