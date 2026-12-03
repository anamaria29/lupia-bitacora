---
title: Principal
---

```js
import {montarBitacora} from "./components/bitacora.js";
import {marcarPagina} from "./components/util.js";
marcarPagina();
const fotos = await FileAttachment("data/fotos.json").json();
const dias = await FileAttachment("data/dias.json").json();
const traza = await FileAttachment("data/traza.json").json();
const app = document.createElement("div");
app.className = "app";
montarBitacora(app, {fotos, dias, traza});
display(app);
```
