import './app.css'
import App from './App.svelte'
import { mount } from "svelte";
import { installTextScale } from './lib/textScale'
import { installViewportHeight } from './lib/viewportHeight'
import { installKeyboard } from './lib/keyboard'
import { installKeyboardState } from './lib/keyboardState.svelte'
import { installNumberPad } from './lib/numberPad.svelte'
import { installTopBar } from './lib/topBar'

installTextScale()
installViewportHeight()
installKeyboard()
installKeyboardState()
installNumberPad()
installTopBar()

const app = mount(App, {
  target: document.getElementById('app') || document.body
})

export default app
