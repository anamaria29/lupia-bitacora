---
title: Método
---

```js
import {montarMetodo} from "./components/metodo.js";
import {marcarPagina} from "./components/util.js";
marcarPagina();
const fotos = await FileAttachment("data/fotos.json").json();
const dias = await FileAttachment("data/dias.json").json();
const traza = await FileAttachment("data/traza.json").json();
const app = document.createElement("div");
app.className = "texto";
montarMetodo(app, {fotos, dias, traza});
display(app);
```
