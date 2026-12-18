// @refresh reload
import { mount, StartClient } from '@solidjs/start/client'

const host = document.getElementById('app')
if (host) mount(() => <StartClient />, host)
