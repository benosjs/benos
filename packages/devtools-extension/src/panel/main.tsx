import { render } from '@benosjs/dom'
import { App } from './App.js'
import { connect, theme } from '../page.js'
import './styles.css'

const connection = connect()
const root = document.getElementById('root') ?? document.body
render(() => <App connection={connection} theme={theme} />, root)
