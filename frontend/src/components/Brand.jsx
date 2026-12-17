import { Link } from 'react-router-dom'

export default function Brand() {
  return (
    <Link to="/" className="flex items-center gap-2 text-base min-[370px]:text-xl font-extrabold tracking-tight sm:text-2xl">
      <img src="/mark.svg" className="w-9 sm:w-12" alt="" />
      <span>FrostRoute <span className="text-primary">AI</span></span>
    </Link>
  )
}

