---
title: Evidencia
---

```js
import {montarEvidencia} from "./components/evidencia.js";
import {marcarPagina} from "./components/util.js";
marcarPagina();
const fotos = await FileAttachment("data/fotos.json").json();
const dias = await FileAttachment("data/dias.json").json();
const app = document.createElement("div");
montarEvidencia(app, {fotos, dias});
display(app);
```
