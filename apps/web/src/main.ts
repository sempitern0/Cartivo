import { mount } from "svelte";
import App from "./App.svelte";
// Onest (OFL-1.1), self-hosted with the app: the interface's one typeface.
import "@fontsource-variable/onest";
mount(App, { target: document.getElementById("app")! });
