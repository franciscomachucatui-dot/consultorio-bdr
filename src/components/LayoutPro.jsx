import { useState } from 'react'

export default function LayoutPro({ tab, setTab, onLogout, children, turnosHoy }) {
  const [open, setOpen] = useState(false)

  const MenuItem = ({ id, label, count, icon }) => (
    <button
      onClick={()=>{setTab(id); setOpen(false)}}
      className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition text-left
        ${tab===id? 'bg-[#1e315f] text-white shadow-lg' : 'text-slate-500 hover:bg-slate-100 hover:text-[#1e315f]'}`}
    >
      <span className="text-lg">{icon}</span>
      <span className="flex-1">{label}</span>
      {count > 0 && <span className={`text-[10px] px-2 py-0.5 rounded-full ${tab===id?'bg-white/20':'bg-slate-200'}`}>{count}</span>}
    </button>
  )

  return (
    <div className="min-h-screen bg-[#f6f7f9] flex">
      {/* SIDEBAR DESKTOP */}
      <aside className="hidden lg:flex w-[280px] bg-white border-r flex-col fixed h-screen">
        <div className="p-6 border-b">
          <img src="/logo-bdr.png" alt="BdR" className="h-10 w-auto object-contain" />
          <p className="text-[10px] tracking-widest text-slate-400 mt-2 font-bold">CONSULTORIO ODONTOLOGICO</p>
        </div>
        <nav className="flex-1 p-4 space-y-1">
          <MenuItem id="dashboard" label="Dashboard" icon="📊" />
          <MenuItem id="agenda" label="Agenda" icon="📅" count={turnosHoy} />
          <MenuItem id="pacientes" label="Pacientes" icon="👥" />
          <MenuItem id="config" label="Configuración" icon="⚙️" />
        </nav>
        <div className="p-4 border-t">
          <div className="bg-[#1e315f] rounded-2xl p-4 text-white">
            <p className="text-xs font-bold">Link de Reservas</p>
            <p className="text-[10px] text-slate-300 mt-1 truncate">{window.location.origin}?reserva=1</p>
            <button onClick={()=>{
              navigator.clipboard.writeText(window.location.origin+'?reserva=1')
              alert('Link copiado')
            }} className="mt-3 w-full bg-white text-[#1e315f] text-xs font-bold py-2 rounded-xl">Copiar Link</button>
          </div>
        </div>
      </aside>

      {/* SIDEBAR MOBILE */}
      {open && <div onClick={()=>setOpen(false)} className="lg:hidden fixed inset-0 bg-black/40 z-40" />}
      <aside className={`lg:hidden fixed z-50 bg-white w-[280px] h-screen transition-transform ${open?'translate-x-0':'-translate-x-full'} flex flex-col`}>
        <div className="p-6 flex justify-between items-center border-b">
          <img src="/logo-bdr.png" alt="BdR" className="h-9 w-auto" />
          <button onClick={()=>setOpen(false)}>✕</button>
        </div>
        <nav className="flex-1 p-4 space-y-1">
          <MenuItem id="dashboard" label="Dashboard" icon="📊" />
          <MenuItem id="agenda" label="Agenda" icon="📅" count={turnosHoy} />
          <MenuItem id="pacientes" label="Pacientes" icon="👥" />
          <MenuItem id="config" label="Configuración" icon="⚙️" />
        </nav>
      </aside>

      {/* CONTENIDO */}
      <div className="flex-1 lg:ml-[280px] flex flex-col min-h-screen">
        {/* TOPBAR */}
        <header className="h-[64px] bg-white border-b flex items-center justify-between px-4 lg:px-8 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button onClick={()=>setOpen(true)} className="lg:hidden p-2 bg-slate-100 rounded-xl">☰</button>
            <h2 className="font-bold text-[#1e315f] capitalize">{tab}</h2>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden md:flex items-center gap-2 text-xs bg-amber-50 border border-amber-200 text-amber-800 px-3 py-1.5 rounded-full">
              <span>⚠️</span> 1 alerta médica hoy
            </div>
            <div className="w-8 h-8 rounded-full bg-[#1e315f] text-white flex items-center justify-center text-xs font-bold">DR</div>
            <button onClick={onLogout} className="text-xs bg-slate-100 hover:bg-red-50 hover:text-red-600 px-3 py-2 rounded-xl font-bold transition">Salir</button>
          </div>
        </header>

        {/* AREA CENTRAL */}
        <main className="flex-1 p-4 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  )
}