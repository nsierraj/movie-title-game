import { render } from 'preact'
import { App } from './ui/App.tsx'
import './ui/styles.css'
import { watchTheme } from './ui/theme.ts'

watchTheme()
render(<App />, document.getElementById('app')!)
