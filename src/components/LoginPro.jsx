import { useState, useEffect } from 'react'
import { supabase } from '../supabaseClient'

export default function LoginPro({ onLogin }) {
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [show, setShow] = useState(false)
  const [recordar, setRecordar] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')
  const [modoRecuperar, setModoRecuperar] = useState(false)
  const [showSoporte, setShowSoporte] = useState(false)

  const telefonoSoporte = "3794 27-7024"
  const whatsappLink = "https://wa.me/5493794277024?text=Hola,%20necesito%20soporte%20del%20sistema%20BdR"

  useEffect(()=>{
    const guardado = localStorage.getItem('bdr_email_recordado')
    if(guardado){ setEmail(guardado); setRecordar(true) }
  },[])

  const handleLogin = async (e) => {
    e.preventDefault()
    setLoading(true); setError(''); setOk('')
    if(recordar){ localStorage.setItem('bdr_email_recordado', email) } else { localStorage.removeItem('bdr_email_recordado') }
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pass })
    setLoading(false)
    if(error){ setError('Mail o contraseña incorrectos'); return }
    if(data.user){ onLogin(data.user) }
  }

  const handleRecuperar = async (e) => {
    e.preventDefault()
    if(!email){ setError('Escribí tu correo institucional primero arriba'); return }
    setLoading(true); setError(''); setOk('')
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin })
    setLoading(false)
    if(error){ setError(error.message); return }
    setOk(`Te enviamos un mail a ${email} para restablecer tu contraseña. Revisá tu bandeja y spam.`)
    setModoRecuperar(false)
  }

  return (
    <div className="min-h-screen flex">
      {/* LADO IZQUIERDO AZUL */}
      <div className="hidden lg:flex w-1/2 bg-[#0f1c3d] relative p-10 flex-col justify-between text-white overflow-hidden">
        <div className="absolute -top-32 -left-32 w-[500px] h-[500px] bg-[#1e315f] rounded-full blur-[80px] opacity-60"></div>
        
        <div className="relative z-10">
          {/* LOGO QUE YA TENES - CON FONDO BLANCO COMO TARJETA */}
          <img 
            src="/logo-bdr.png" 
            alt="Consultorio Odontologico BdR" 
            className="h-14 w-auto bg-white px-4 py-2 rounded-xl shadow-lg object-contain"
            onError={(e)=>{ e.currentTarget.src="/logo-bdr-dark.png" }} 
          />
        </div>

        <div className="relative z-10">
          <h1 className="text-5xl font-bold leading-tight">Gestión clínica<br/>inteligente y<br/><span className="opacity-60">simplificada.</span></h1>
          <p className="mt-6 text-sm opacity-70 max-w-sm">Sistema integral BdR para administración de turnos, pacientes y seguimiento clínico.</p>
          <div className="w-12 h-1 bg-white/30 mt-8"></div>
        </div>
        <div className="text-[11px] opacity-40">© 2026 Consultorio Odontológico BdR • Sistema seguro</div>
      </div>

      {/* LADO DERECHO LOGIN */}
      <div className="flex-1 bg-[#f8fafc] flex items-center justify-center p-6">
        <div className="w-full max-w-[380px]">
          <h2 className="text-3xl font-bold text-[#1e315f]">Bienvenido de nuevo</h2>
          <p className="text-sm text-slate-400 mt-1">Ingresá con tu cuenta institucional</p>
          
          <form onSubmit={modoRecuperar ? handleRecuperar : handleLogin} className="mt-8 space-y-4">
            <div>
              <label className="text-xs font-bold text-slate-500">Correo institucional</label>
              <input value={email} onChange={e=>setEmail(e.target.value)} placeholder="doctor@consultoriobdr.com" className="mt-2 w-full border border-slate-200 p-3.5 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#1e315f]" />
            </div>

            {!modoRecuperar && (
              <div>
                <label className="text-xs font-bold text-slate-500">Contraseña</label>
                <div className="relative mt-2">
                  <input type={show ? 'text' : 'password'} value={pass} onChange={e=>setPass(e.target.value)} placeholder="••••••••" className="w-full border border-slate-200 p-3.5 rounded-xl text-sm bg-white pr-10 focus:outline-none focus:ring-2 focus:ring-[#1e315f]" />
                  <button type="button" onClick={()=>setShow(!show)} className="absolute right-3 top-3.5 text-slate-400 text-sm">{show?'🙈':'👁️'}</button>
                </div>
              </div>
            )}

            {!modoRecuperar && (
              <div className="flex justify-between items-center">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={recordar} onChange={e=>setRecordar(e.target.checked)} className="rounded" />
                  <span className="text-xs text-slate-500">Recordarme en este equipo</span>
                </label>
                <button type="button" onClick={()=>setModoRecuperar(true)} className="text-xs text-slate-400 hover:text-[#1e315f] font-bold">¿Olvidaste tu contraseña?</button>
              </div>
            )}

            {error && <div className="bg-red-50 text-red-600 text-xs p-3 rounded-xl border border-red-100">{error}</div>}
            {ok && <div className="bg-green-50 text-green-700 text-xs p-3 rounded-xl border border-green-100">{ok}</div>}

            <button disabled={loading} className="w-full bg-[#1e315f] text-white p-3.5 rounded-xl font-bold text-sm shadow-lg disabled:opacity-50">
              {loading ? 'Procesando...' : modoRecuperar ? 'Enviar link de recuperación' : 'Ingresar al Sistema'}
            </button>

            {modoRecuperar && (
              <button type="button" onClick={()=>{setModoRecuperar(false); setError(''); setOk('')}} className="w-full bg-slate-100 p-3 rounded-xl text-xs font-bold">← Volver al login</button>
            )}

            <div className="flex justify-between items-center pt-8 text-[11px] text-slate-400">
              <span>🔒 Acceso seguro y encriptado</span>
              <button type="button" onClick={()=>setShowSoporte(true)} className="font-bold hover:text-[#1e315f]">💬 Soporte técnico</button>
            </div>
          </form>
        </div>
      </div>

      {/* MODAL SOPORTE */}
      {showSoporte && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-6 z-50">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl">
            <h3 className="font-bold text-[#1e315f] text-lg">Soporte Técnico BdR</h3>
            <p className="text-sm text-slate-500 mt-2">Comuníquese con soporte técnico para asistencia del sistema.</p>
            <div className="mt-4 bg-slate-50 p-4 rounded-xl border">
              <p className="text-[10px] text-slate-400 font-bold tracking-widest">TELÉFONO / WHATSAPP</p>
              <p className="text-lg font-black text-[#1e315f] mt-1">{telefonoSoporte}</p>
              <p className="text-xs text-slate-500 mt-2">Corrientes - Lun a Vie 8:00 a 20:00 hs</p>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <a href={whatsappLink} target="_blank" rel="noreferrer" className="bg-[#25D366] text-white p-3 rounded-xl text-xs font-bold text-center shadow">WhatsApp</a>
              <button onClick={()=>setShowSoporte(false)} className="bg-slate-100 p-3 rounded-xl text-xs font-bold">Cerrar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}