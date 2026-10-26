import { useState } from "react"
import { supabase } from "../supabaseClient"

export default function PacientesList() {
  const [filtro, setFiltro] = useState("")
  const [showNuevo, setShowNuevo] = useState(false)
  const [form, setForm] = useState({
    apellido: '', nombres: '', dni: '', nacimiento: '',
    telefono: '', tel2: '', direccion: '', ciudad: '',
    obraSocial: '', planOS: '', nAfiliado: '', email: '',
    observacionesGenerales: ''
  })

  const guardar = async () => {
    if(!form.apellido || !form.nombres || !form.dni) return alert("Faltan datos obligatorios *")
    
    const { error } = await supabase.from('pacientes').insert([{
      apellido: form.apellido.toUpperCase(),
      nombres: form.nombres.toUpperCase(),
      dni: form.dni,
      fecha_nacimiento: form.nacimiento || null,
      telefono: form.telefono,
      telefono2: form.tel2,
      direccion: form.direccion?.toUpperCase(),
      localidad: form.ciudad?.toUpperCase(),
      ciudad: form.ciudad,
      obra_social: form.obraSocial?.toUpperCase() || 'PARTICULAR',
      plan_os: form.planOS,
      n_afiliado: form.nAfiliado,
      email: form.email,
      observaciones: form.observacionesGenerales
    }])
    
    if(error) alert(error.message)
    else {
      alert("Paciente guardado!")
      setShowNuevo(false)
      setForm({ apellido: '', nombres: '', dni: '', nacimiento: '', telefono: '', tel2: '', direccion: '', ciudad: '', obraSocial: '', planOS: '', nAfiliado: '', email: '', observacionesGenerales: '' })
    }
  }

  return (
    <div className="p-4">
      <div className="bg-white rounded-xl border p-6">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold">Pacientes</h1>
          <button onClick={()=>setShowNuevo(true)} className="bg-[#1e2a4a] text-white px-4 py-2 rounded-lg font-bold">+ Nuevo</button>
        </div>

        {/* ESTE ES EL FORMULARIO NUEVO - IGUAL A LA FICHA */}
        {showNuevo && (
          <div className="bg-slate-50 border-2 border-slate-200 rounded-2xl p-4 mb-6">
            <h3 className="font-bold text-lg mb-4">Nuevo Paciente</h3>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="text-[10px] font-bold text-slate-500">APELLIDO *</label><input className="w-full bg-white border rounded-xl p-2.5 text-sm" value={form.apellido} onChange={e=>setForm({...form, apellido: e.target.value})} /></div>
              <div><label className="text-[10px] font-bold text-slate-500">NOMBRES *</label><input className="w-full bg-white border rounded-xl p-2.5 text-sm" value={form.nombres} onChange={e=>setForm({...form, nombres: e.target.value})} /></div>
              <div><label className="text-[10px] font-bold text-slate-500">DNI *</label><input className="w-full bg-white border rounded-xl p-2.5 text-sm" value={form.dni} onChange={e=>setForm({...form, dni: e.target.value})} /></div>
              <div><label className="text-[10px] font-bold text-slate-500">NACIMIENTO *</label><input type="date" className="w-full bg-white border rounded-xl p-2.5 text-sm" value={form.nacimiento} onChange={e=>setForm({...form, nacimiento: e.target.value})} /></div>
              <div><label className="text-[10px] font-bold text-slate-500">TELÉFONO *</label><input className="w-full bg-white border rounded-xl p-2.5 text-sm" value={form.telefono} onChange={e=>setForm({...form, telefono: e.target.value})} /></div>
              <div><label className="text-[10px] font-bold text-slate-500">TEL 2</label><input className="w-full bg-white border rounded-xl p-2.5 text-sm" value={form.tel2} onChange={e=>setForm({...form, tel2: e.target.value})} /></div>
              <div><label className="text-[10px] font-bold text-slate-500">DIRECCIÓN</label><input className="w-full bg-white border rounded-xl p-2.5 text-sm" value={form.direccion} onChange={e=>setForm({...form, direccion: e.target.value})} /></div>
              <div><label className="text-[10px] font-bold text-slate-500">CIUDAD</label><input className="w-full bg-white border rounded-xl p-2.5 text-sm" value={form.ciudad} onChange={e=>setForm({...form, ciudad: e.target.value})} /></div>
              <div><label className="text-[10px] font-bold text-slate-500">OBRA SOCIAL</label><input className="w-full bg-white border rounded-xl p-2.5 text-sm" value={form.obraSocial} onChange={e=>setForm({...form, obraSocial: e.target.value})} /></div>
              <div><label className="text-[10px] font-bold text-slate-500">PLAN OS</label><input className="w-full bg-white border rounded-xl p-2.5 text-sm" value={form.planOS} onChange={e=>setForm({...form, planOS: e.target.value})} /></div>
              <div><label className="text-[10px] font-bold text-slate-500">N° AFILIADO</label><input className="w-full bg-white border rounded-xl p-2.5 text-sm" value={form.nAfiliado} onChange={e=>setForm({...form, nAfiliado: e.target.value})} /></div>
              <div><label className="text-[10px] font-bold text-slate-500">EMAIL</label><input type="email" className="w-full bg-white border rounded-xl p-2.5 text-sm" value={form.email} onChange={e=>setForm({...form, email: e.target.value})} /></div>
            </div>
            <div className="mt-3"><label className="text-[10px] font-bold text-slate-500">OBSERVACIONES GENERALES</label><textarea className="w-full bg-white border rounded-xl p-2.5 text-sm h-20" value={form.observacionesGenerales} onChange={e=>setForm({...form, observacionesGenerales: e.target.value})}></textarea></div>
            <div className="flex gap-2 mt-4">
              <button onClick={guardar} className="flex-1 bg-[#1e2a4a] text-white py-3 rounded-xl font-bold">Guardar Paciente</button>
              <button onClick={()=>setShowNuevo(false)} className="px-4 bg-white border rounded-xl">Cancelar</button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}