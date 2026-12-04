import { mount } from 'svelte'
import HelloSvelte from './HelloSvelte.svelte'

mount(HelloSvelte, { target: document.querySelector('#main') })
