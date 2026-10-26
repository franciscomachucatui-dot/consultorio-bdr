import { useState, useEffect } from 'react'
import { supabase } from '../supabaseClient'

const ROLES = [
  { id:'admin', label:'Admin', color:'bg-purple-600' },
  { id:'doctor', label:'Doctor/a', color:'bg-[#1e315f]' },
  { id:'secretaria', label:'Secretaria', color:'bg-emerald-600' },
]

export default function AdminUsuarios(){
  const [perfiles, setPerfiles] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [editando, setEditando] = useState(null) // id del usuario que se edita
  const [form, setForm] = useState({ email:'', password:'', rol:'secretaria', nombre:'', apellido:'', dni:'', telefono:'', direccion:'', matricula:'', especialidad:'' })
  const [avatarFile, setAvatarFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const [toast, setToast] = useState(null)

  useEffect(()=>{ cargar() },[])
  
  const cargar = async ()=> {
    let { data } = await supabase.from('perfiles').select('*').order('created_at',{ascending:false})
    if(!data || data.length===0){
      const { data: old } = await supabase.from('profiles').select('*').order('created_at',{ascending:false})
      if(old && old.length>0){
        data = old.map(o=>({
          id: o.id, email: o.email, rol: o.role || o.rol || 'secretaria', role: o.role,
          nombre: o.nombre || '', apellido: o.apellido || '', dni: o.dni || '',
          telefono: o.telefono || '', direccion: o.direccion || '',
          matricula: o.matricula || '', especialidad: o.especialidad || '',
          avatar_url: o.avatar_url || null, created_at: o.created_at
        }))
      }
    }
    if(data) setPerfiles(data)
  }

  const showToast = (m)=>{ setToast(m); setTimeout(()=>setToast(null),3500) }

  const handleAvatar = (e)=>{
    const file = e.target.files[0]
    if(file){ setAvatarFile(file); setPreview(URL.createObjectURL(file)) }
  }

  const resetForm = ()=>{
    setForm({ email:'', password:'', rol:'secretaria', nombre:'', apellido:'', dni:'', telefono:'', direccion:'', matricula:'', especialidad:'' })
    setAvatarFile(null); setPreview(null); setEditando(null); setShowForm(false)
  }

  const iniciarEdicion = (p)=>{
    setEditando(p.id)
    setForm({
      email: p.email || '',
      password: '', // no se edita password aquí
      rol: p.rol || p.role || 'secretaria',
      nombre: p.nombre || '',
      apellido: p.apellido || '',
      dni: p.dni || '',
      telefono: p.telefono || '',
      direccion: p.direccion || '',
      matricula: p.matricula || '',
      especialidad: p.especialidad || '',
    })
    setPreview(p.avatar_url || null)
    setAvatarFile(null)
    setShowForm(true)
    window.scrollTo({top:0, behavior:'smooth'})
  }

  // CREAR O ACTUALIZAR
  const guardarUsuario = async (e)=>{
    e.preventDefault()
    if(!editando && (!form.email || !form.password)) return showToast('Falta email y contraseña')
    if(form.rol==='doctor' && !form.matricula) return showToast('Matrícula obligatoria para Doctor')
    setGuardando(true)

    let userId = editando
    let avatar_url = preview && !preview.startsWith('blob:') ? preview : null

    // Si hay archivo nuevo, subir
    if(avatarFile){
      const idParaSubir = editando || `temp_${Date.now()}`
      const nombreArchivo = `${idParaSubir}/${Date.now()}_${avatarFile.name}`
      const { error: upError } = await supabase.storage.from('avatars').upload(nombreArchivo, avatarFile)
      if(!upError){
        const { data } = supabase.storage.from('avatars').getPublicUrl(nombreArchivo)
        avatar_url = data.publicUrl
      }
    }

    if(editando){
      // === EDITAR ===
      const datosUpdate = {
        rol: form.rol,
        nombre: form.nombre,
        apellido: form.apellido,
        dni: form.dni,
        telefono: form.telefono,
        direccion: form.direccion,
        matricula: form.matricula,
        especialidad: form.especialidad,
        ...(avatar_url && { avatar_url })
      }
      const { error } = await supabase.from('perfiles').update(datosUpdate).eq('id', editando)
      if(error){
        // fallback a profiles
        await supabase.from('profiles').update({...datosUpdate, role: form.rol}).eq('id', editando)
      }
      showToast(`✅ ${form.nombre} ${form.apellido} actualizado`)
    } else {
      // === CREAR ===
      const { data: authData, error: authError } = await supabase.auth.signUp({ email: form.email, password: form.password })
      if(authError){ setGuardando(false); return showToast(authError.message) }
      userId = authData.user?.id || authData.session?.user?.id
      if(!userId){ setGuardando(false); return showToast('Usuario creado, debe confirmar email.') }

      // Si subimos avatar con temp id, resubir con id real
      if(avatarFile && avatar_url && avatar_url.includes('temp_')){
         // ya se subió con temp, lo dejamos así o lo resubimos
      }

      const { error: perfilError } = await supabase.from('perfiles').insert([{
        id: userId, email: form.email, rol: form.rol, nombre: form.nombre, apellido: form.apellido,
        dni: form.dni, telefono: form.telefono, direccion: form.direccion,
        matricula: form.matricula, especialidad: form.especialidad, avatar_url
      }])
      if(perfilError) showToast('Error: '+perfilError.message)
      else showToast(`✅ ${form.nombre} ${form.apellido} creado`)
    }

    resetForm()
    cargar()
    setGuardando(false)
  }

  const eliminarPerfil = async (id)=>{
    if(!confirm('¿Eliminar usuario de la lista? No borra el login, solo el perfil.')) return
    await supabase.from('perfiles').delete().eq('id', id)
    await supabase.from('profiles').delete().eq('id', id)
    showToast('Eliminado')
    cargar()
  }

  return (
    <div className="space-y-5 max-w-5xl mx-auto">
      {toast && <div className="fixed top-4 right-4 z-[9999] bg-[#1e315f] text-white px-5 py-3 rounded-2xl shadow-xl text-sm font-bold">{toast}</div>}

      <div className="bg-white p-5 rounded-2xl border flex justify-between items-center">
        <div><h2 className="font-black text-[#1e315f]">Gestión de Usuarios ({perfiles.length})</h2><p className="text-xs text-slate-500">Editá los viejos para completarles datos.</p></div>
        <button onClick={()=>{ if(showForm) resetForm(); else setShowForm(true)}} className="bg-[#1e315f] text-white px-5 py-2.5 rounded-xl font-bold text-sm">{showForm?'✕ Cerrar':'＋ Nuevo'}</button>
      </div>

      {showForm && (
        <form onSubmit={guardarUsuario} className="bg-white p-6 rounded-[20px] border shadow-sm space-y-4">
          <div className="flex gap-4 items-start">
            <div className="w-24 h-24 bg-slate-100 rounded-2xl overflow-hidden flex items-center justify-center border-2 border-dashed shrink-0">
              {preview ? <img src={preview} className="w-full h-full object-cover"/> : <span className="text-3xl">👤</span>}
            </div>
            <div className="flex-1">
              <div className="font-black text-sm text-[#1e315f]">{editando ? `Editando: ${form.email}` : 'Nuevo usuario'}</div>
              <label className="text-[11px] font-bold text-slate-500 mt-2 block">Foto / Avatar</label>
              <input type="file" accept="image/*" onChange={handleAvatar} className="block text-xs mt-1 file:bg-[#1e315f] file:text-white file:px-3 file:py-1.5 file:rounded-lg file:border-0"/>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-3">
            <div><label className="text-[11px] font-bold">Nombre *</label><input value={form.nombre} onChange={e=>setForm({...form,nombre:e.target.value})} className="w-full border p-2.5 rounded-xl text-sm mt-1" required/></div>
            <div><label className="text-[11px] font-bold">Apellido *</label><input value={form.apellido} onChange={e=>setForm({...form,apellido:e.target.value})} className="w-full border p-2.5 rounded-xl text-sm mt-1" required/></div>
            <div><label className="text-[11px] font-bold">DNI</label><input value={form.dni} onChange={e=>setForm({...form,dni:e.target.value})} className="w-full border p-2.5 rounded-xl text-sm mt-1"/></div>
            <div><label className="text-[11px] font-bold">Teléfono</label><input value={form.telefono} onChange={e=>setForm({...form,telefono:e.target.value})} className="w-full border p-2.5 rounded-xl text-sm mt-1"/></div>
            <div className="md:col-span-2"><label className="text-[11px] font-bold">Dirección</label><input value={form.direccion} onChange={e=>setForm({...form,direccion:e.target.value})} className="w-full border p-2.5 rounded-xl text-sm mt-1"/></div>
            {!editando && <>
              <div><label className="text-[11px] font-bold">Email *</label><input value={form.email} onChange={e=>setForm({...form,email:e.target.value})} type="email" className="w-full border p-2.5 rounded-xl text-sm mt-1" required={editando?false:true}/></div>
              <div><label className="text-[11px] font-bold">Contraseña *</label><input value={form.password} onChange={e=>setForm({...form,password:e.target.value})} className="w-full border p-2.5 rounded-xl text-sm mt-1" required={editando?false:true} placeholder={editando?'No se cambia aquí':''}/></div>
            </>}
          </div>

          <div className="flex gap-2">{ROLES.map(r=><button key={r.id} type="button" onClick={()=>setForm({...form,rol:r.id})} className={`flex-1 py-2.5 rounded-xl text-xs font-black border-2 ${form.rol===r.id? r.color+' text-white border-transparent':'bg-white border-slate-200 text-slate-500'}`}>{r.label}</button>)}</div>

          {form.rol==='doctor' && (
            <div className="bg-blue-50 border border-blue-200 p-4 rounded-2xl grid md:grid-cols-2 gap-3">
              <div><label className="text-[11px] font-black text-[#1e315f]">Matrícula *</label><input value={form.matricula} onChange={e=>setForm({...form,matricula:e.target.value})} className="w-full border p-2.5 rounded-xl text-sm mt-1" required/></div>
              <div><label className="text-[11px] font-bold text-[#1e315f]">Especialidad</label><input value={form.especialidad} onChange={e=>setForm({...form,especialidad:e.target.value})} className="w-full border p-2.5 rounded-xl text-sm mt-1"/></div>
            </div>
          )}

          <div className="flex gap-2">
            <button type="button" onClick={resetForm} className="flex-1 bg-slate-100 p-3 rounded-xl font-bold text-sm">Cancelar</button>
            <button disabled={guardando} className="flex-[2] bg-[#1e315f] text-white p-3 rounded-xl font-bold text-sm">{guardando?'Guardando...': editando ? '💾 Guardar cambios' : '✅ Crear usuario'}</button>
          </div>
        </form>
      )}

      <div className="grid md:grid-cols-2 gap-3">
        {perfiles.map(p=>(
          <div key={p.id} className="bg-white p-4 rounded-2xl border flex gap-3 items-center hover:shadow-sm">
            <div className="w-14 h-14 rounded-2xl bg-slate-100 overflow-hidden flex items-center justify-center font-black text-[#1e315f] shrink-0">
              {p.avatar_url ? <img src={p.avatar_url} className="w-full h-full object-cover"/> : (p.nombre?.[0]||p.email[0]).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-bold text-sm truncate">{p.nombre ? `${p.nombre} ${p.apellido}` : <span className="text-amber-600">⚠️ Sin nombre - Editar</span>} <span className={`ml-2 text-[10px] px-2 py-0.5 rounded-full text-white ${p.rol==='admin'?'bg-purple-600':p.rol==='doctor'?'bg-[#1e315f]':'bg-emerald-600'}`}>{p.rol||p.role}</span></div>
              <div className="text-xs text-slate-500 truncate">{p.email}</div>
              <div className="text-[11px] text-slate-400 truncate">{p.telefono ? `📱 ${p.telefono}` : 'Sin teléfono'} {p.matricula && `• MP ${p.matricula}`}</div>
            </div>
            <div className="flex flex-col gap-1">
              <button onClick={()=>iniciarEdicion(p)} className="text-xs bg-[#1e315f] text-white px-3 py-1.5 rounded-xl font-bold">✏️ Editar</button>
              <button onClick={()=>eliminarPerfil(p.id)} className="text-[10px] bg-red-50 text-red-600 px-3 py-1 rounded-xl font-bold">Borrar</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}