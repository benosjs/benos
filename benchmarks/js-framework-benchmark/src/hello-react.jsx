import { useState } from 'react'
import { createRoot } from 'react-dom/client'

// Hello-world size baseline: one component, one counter, one button.
function Counter() {
  const [count, setCount] = useState(0)
  return (
    <button onClick={() => setCount((value) => value + 1)}>
      Count: {count}
    </button>
  )
}

createRoot(document.querySelector('#main')).render(<Counter />)
