#!/usr/bin/env node
/* global process */
import { main } from '../dist/js/cli.production.js'

process.exitCode = await main(process.argv.slice(2))
