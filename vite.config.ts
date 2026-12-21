import { defineConfig } from "vite";

export default defineConfig({
  // Относительный base — сборка работает на любом статическом хостинге,
  // включая подкаталог (GitHub Pages и т.п.). См. ТЗ §2 «Запуск».
  base: "./",
});
