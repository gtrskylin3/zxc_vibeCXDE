import { readFileSync, writeFileSync } from "node:fs";
const data = (path, type) =>
  "data:" + type + ";base64," + readFileSync("dist/" + path).toString("base64");
const read = (path) => readFileSync("dist/" + path, "utf8");
let html = read("index.html"),
  js;
html = html.replace(/<script [^>]+src="\/(.*?)"><\/script>/, (_, path) => {
  js = read(path);
  return "";
});
html = html.replace(
  /<link rel="stylesheet" [^>]*href="\/(.*?)">/,
  (_, path) =>
    "<style>" +
    read(path).replace(/\/assets\/[\w.-]+\.woff2/g, (p) =>
      data(p, "font/woff2"),
    ) +
    "</style>",
);
const assets = { model: data("pudge_dota_2.glb", "model/gltf-binary") };
for (const name of ["hero_die", "enemy_die", "attack"])
  assets[name] = data(name + ".mp3", "audio/mpeg");
if (!js) throw new Error("Missing game script");
html = html.replace(
  "</body>",
  () =>
    '<script type="module">window.files=' +
    JSON.stringify(assets) +
    ";\n" +
    js.replaceAll("</script", "<\\/script") +
    "</script></body>",
);
html += "\n<!--\n" + read("NOTICE.txt") + "\n-->";
writeFileSync("dist/Pudge-Raid.html", html);
