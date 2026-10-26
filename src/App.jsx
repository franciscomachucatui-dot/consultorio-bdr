import { useState, useEffect } from 'react'
import { supabase } from './supabaseClient'
import ReservaOnline from './components/ReservaOnline'
import LoginPro from './components/LoginPro'
import FichaPacientePro from './components/FichaPacientePro'
import AdminUsuarios from './components/AdminUsuarios'
import AgendaPro from './components/AgendaPro'
import ConfigHorariosPro from './components/ConfigHorariosPro'
import DashboardHome from './components/DashboardHome'

const FORM_VACIO = { 
  apellido:'', nombres:'', dni:'', fecha_nacimiento:'', direccion:'', localidad:'', provincia:'', 
  telefono:'', telefono2:'', email:'', obra_social:'', obra_social_plan:'', afiliado_numero:'', observaciones:''
}

const TRATAMIENTOS_BASE = [
  { desc: 'Consulta / Diagnóstico', precio: 15000 },
  { desc: 'Limpieza + Fluorización', precio: 35000 },
  { desc: 'Extracción simple', precio: 40000 },
  { desc: 'Extracción muela juicio', precio: 80000 },
  { desc: 'Endodoncia unirradicular', precio: 90000 },
  { desc: 'Endodoncia multirradicular', precio: 120000 },
  { desc: 'Corona porcelana', precio: 180000 },
  { desc: 'Prótesis completa', precio: 250000 },
  { desc: 'Blanqueamiento', precio: 70000 },
  { desc: 'Ortodoncia - cuota', precio: 50000 },
]

function CajaPresupuestosPro({ pacientes }){
  const [tab, setTab] = useState('presupuestos')
  const [presupuestos, setPresupuestos] = useState([])
  const [caja, setCaja] = useState([])
  const [showPresu, setShowPresu] = useState(false)
  const [filtroFecha, setFiltroFecha] = useState(new Date().toISOString().slice(0,10))
  const [form, setForm] = useState({ paciente_id:'', descuento:0, observaciones:'', estado:'borrador', validez:'15', plan:'', forma_pago:'Contado / Transferencia / Efectivo' })
  const [items, setItems] = useState([{ descripcion:'', cantidad:1, precio_unitario:0 }])
  const [formCaja, setFormCaja] = useState({ tipo:'ingreso', concepto:'', monto:'', metodo_pago:'efectivo', paciente_id:'' })
  const [busqPresu, setBusqPresu] = useState('')
  const [modalCobro, setModalCobro] = useState(null)
  const [presuVer, setPresuVer] = useState(null)
  const [cobradosIds, setCobradosIds] = useState(new Set())

  useEffect(()=>{ cargarTodo() },[])
  const cargarTodo = async ()=>{
    const { data: p } = await supabase.from('presupuestos').select('*, pacientes(*)').order('created_at',{ascending:false})
    if(p) setPresupuestos(p)
    const { data: c } = await supabase.from('caja_movimientos').select('*, pacientes(apellido,nombres)').order('fecha',{ascending:false}).order('created_at',{ascending:false})
    let cajaUnificada = c || []
    try{
      const { data: cc } = await supabase.from('cuenta_corriente').select('*, pacientes(apellido,nombres)').order('fecha',{ascending:false})
      if(cc){
        const ccPagos = cc.filter(x=> parseFloat(x.monto)>0).map(x=>({
          id: 'cc-'+x.id, fecha: x.fecha, tipo: 'ingreso',
          concepto: `${x.concepto} - ${x.pacientes?.apellido||''} (Cuenta)`,
          monto: Math.abs(parseFloat(x.monto)), paciente_id: x.paciente_id,
          pacientes: x.pacientes, metodo_pago: x.forma_pago, es_cuenta: true
        }))
        cajaUnificada = [...cajaUnificada, ...ccPagos]
      }
    }catch{}
    cajaUnificada.sort((a,b)=> new Date(b.fecha)-new Date(a.fecha))
    setCaja(cajaUnificada)
    if(c) setCobradosIds(new Set(c.filter(x=>x.presupuesto_id).map(x=>x.presupuesto_id)))
  }

  const subtotal = items.reduce((s,i)=> s + (Number(i.cantidad||0)*Number(i.precio_unitario||0)),0)
  const total = subtotal - Number(form.descuento||0)

  const guardarPresupuesto = async (e)=>{
    e.preventDefault()
    if(!form.paciente_id) return alert('Elegí paciente')
    const numero = `PRES-${Date.now().toString().slice(-6)}`
    const obsFull = `${form.observaciones||''}\n\nPLAN: ${form.plan||'-'}\nFORMA PAGO: ${form.forma_pago}\nVALIDEZ: ${form.validez} días`
    const { error } = await supabase.from('presupuestos').insert([{ paciente_id: form.paciente_id, numero, items, subtotal, descuento: form.descuento, total, estado: form.estado, observaciones: obsFull }])
    if(error) alert(error.message)
    else { setShowPresu(false); setForm({ paciente_id:'', descuento:0, observaciones:'', estado:'borrador', validez:'15', plan:'', forma_pago:'Contado / Transferencia / Efectivo' }); setItems([{ descripcion:'', cantidad:1, precio_unitario:0 }]); cargarTodo() }
  }

  const cambiarEstado = async (id, nuevo)=>{ await supabase.from('presupuestos').update({ estado: nuevo }).eq('id', id); cargarTodo(); if(presuVer?.id===id) setPresuVer({...presuVer, estado:nuevo}) }

  const confirmarCobroFinal = async ()=>{
    if(!modalCobro) return
    const presu = modalCobro.presu
    if(cobradosIds.has(presu.id)){ alert('Este presupuesto YA fue cobrado'); setModalCobro(null); return }
    const { error } = await supabase.from('caja_movimientos').insert([{ tipo:'ingreso', concepto:`Cobro ${presu.numero} - ${presu.pacientes?.apellido} ${presu.pacientes?.nombres}`, monto: presu.total, paciente_id: presu.paciente_id, presupuesto_id: presu.id, metodo_pago: modalCobro.metodo, fecha: new Date().toISOString().slice(0,10) }])
    if(error){ alert(error.message); return }
    await supabase.from('presupuestos').update({ estado:'aprobado' }).eq('id', presu.id)
    setModalCobro(null); cargarTodo()
  }

  const guardarMovimiento = async (e)=>{
    e.preventDefault()
    const { error } = await supabase.from('caja_movimientos').insert([{ ...formCaja, monto: Number(formCaja.monto), fecha: filtroFecha, paciente_id: formCaja.paciente_id||null }])
    if(error) alert(error.message)
    else { setFormCaja({ tipo:'ingreso', concepto:'', monto:'', metodo_pago:'efectivo', paciente_id:'' }); cargarTodo() }
  }

  const textoWhatsApp = (pr)=>{
    const itemsTxt = pr.items?.map((it,i)=>`${i+1}. ${it.descripcion} x${it.cantidad} - $${Number(it.precio_unitario).toLocaleString('es-AR')}`).join('\n')
    return `*CONSULTORIO ODONTOLÓGICO BdR*\n*PRESUPUESTO ${pr.numero}*\n\nHola ${pr.pacientes?.nombres} ${pr.pacientes?.apellido}!\nTe enviamos tu plan:\n\n${itemsTxt}\n\n*TOTAL: $${Number(pr.total).toLocaleString('es-AR')}*\n\n${pr.observaciones||''}\n\n¿Lo aprobás? Respondé con ✅\nValidez ${form.validez||15} días.`
  }
  const enviarWhatsApp = (pr)=>{
    const telefono = pr.pacientes?.telefono?.replace(/\D/g,'')
    const texto = encodeURIComponent(textoWhatsApp(pr))
    const url = telefono ? `https://wa.me/54${telefono}?text=${texto}` : `https://wa.me/?text=${texto}`
    window.open(url, '_blank')
    cambiarEstado(pr.id, 'enviado')
  }

  const presupuestosFiltrados = presupuestos.filter(pr => `${pr.numero} ${pr.pacientes?.apellido} ${pr.pacientes?.nombres}`.toLowerCase().includes(busqPresu.toLowerCase()))
  const balanceDia = caja.filter(c=>c.fecha===filtroFecha)
  const ingresosDia = balanceDia.filter(c=>c.tipo==='ingreso').reduce((s,c)=>s+Number(c.monto),0)
  const egresosDia = balanceDia.filter(c=>c.tipo==='egreso').reduce((s,c)=>s+Number(c.monto),0)
  const ingresosMes = caja.filter(c=> c.fecha?.slice(0,7)===filtroFecha.slice(0,7) && c.tipo==='ingreso').reduce((s,c)=>s+Number(c.monto),0)

  return (
    <div className="space-y-5 max-w-6xl mx-auto">
      {modalCobro && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-[#1e315f]/50 backdrop-blur-sm" onClick={()=>setModalCobro(null)}></div>
          <div className="relative bg-white rounded-[24px] shadow-2xl max-w-md w-full p-7 border">
            <div className="w-12 h-12 bg-emerald-50 rounded-full flex items-center justify-center text-xl mb-4">💰</div>
            <h3 className="font-black text-[#1e315f] text-lg">¿Confirmar cobro?</h3>
            <p className="text-sm text-slate-600 mt-2">Vas a registrar <b className="text-[#1e315f]">${Number(modalCobro.presu.total).toLocaleString('es-AR')}</b> para <b>{modalCobro.presu.pacientes?.apellido} {modalCobro.presu.pacientes?.nombres}</b></p>
            <div className="mt-4"><label className="text-[11px] font-bold">Método de pago</label><select value={modalCobro.metodo} onChange={e=>setModalCobro({...modalCobro, metodo:e.target.value})} className="w-full border p-2.5 rounded-xl text-sm mt-1"><option value="efectivo">Efectivo</option><option value="transferencia">Transferencia</option><option value="debito">Débito</option><option value="credito">Crédito</option><option value="obra_social">Obra Social</option></select></div>
            <div className="flex gap-3 mt-6"><button onClick={()=>setModalCobro(null)} className="flex-1 bg-slate-100 p-3 rounded-xl font-bold text-sm">Cancelar</button><button onClick={confirmarCobroFinal} className="flex-1 bg-emerald-600 text-white p-3 rounded-xl font-bold text-sm">Sí, cobrar</button></div>
          </div>
        </div>
      )}
      {presuVer && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-2 sm:p-6 bg-black/50 backdrop-blur-sm overflow-auto">
          <div className="bg-white w-full max-w-[800px] rounded-[16px] shadow-2xl overflow-hidden my-6">
            <div className="no-print bg-slate-50 p-3 border-b flex justify-between items-center"><div className="font-bold text-sm">Plan {presuVer.numero}</div><div className="flex gap-2"><button onClick={()=>setPresuVer(null)} className="bg-white border px-4 py-1.5 rounded-xl text-sm font-bold">Cerrar</button><button onClick={()=>enviarWhatsApp(presuVer)} className="bg-[#25D366] text-white px-4 py-1.5 rounded-xl text-sm font-bold">WhatsApp</button><button onClick={()=>window.print()} className="bg-[#1e315f] text-white px-4 py-1.5 rounded-xl text-sm font-bold">🖨️ Imprimir</button></div></div>
            <div id="print-area" className="p-8 bg-white text-slate-800">
              <div className="flex justify-between items-start border-b-2 border-[#1e315f] pb-4"><div className="flex gap-3 items-center"><img src="/logo-bdr.png" alt="BdR" className="h-14 w-auto"/><div><div className="font-black text-[#1e315f] text-xl tracking-widest">BdR</div><div className="text-[10px] tracking-widest text-slate-500 font-bold">CONSULTORIO ODONTOLOGICO</div></div></div><div className="text-right"><div className="font-black text-[#1e315f] text-lg">PRESUPUESTO</div><div className="font-mono text-sm">{presuVer.numero}</div><div className="text-xs text-slate-500">{new Date(presuVer.created_at).toLocaleDateString('es-AR')}</div><div className={`mt-1 inline-block text-[10px] px-2 py-0.5 rounded-full text-white ${presuVer.estado==='aprobado'?'bg-emerald-600':presuVer.estado==='enviado'?'bg-blue-600':'bg-slate-400'}`}>{presuVer.estado.toUpperCase()}</div></div></div>
              <div className="grid grid-cols-2 gap-6 mt-6 text-sm"><div><div className="text-[10px] font-black text-slate-400">PACIENTE</div><div className="font-bold text-base">{presuVer.pacientes?.apellido} {presuVer.pacientes?.nombres}</div><div className="text-xs text-slate-600">DNI: {presuVer.pacientes?.dni} • Tel: {presuVer.pacientes?.telefono}</div></div><div className="text-right"><div className="text-[10px] font-black text-slate-400">DOCTOR</div><div className="font-bold">Consultorio BdR</div></div></div>
              <div className="mt-6"><table className="w-full text-sm border rounded-xl overflow-hidden"><thead className="bg-[#1e315f] text-white text-[11px]"><tr><th className="text-left p-2.5">#</th><th className="text-left p-2.5">Tratamiento</th><th className="text-center p-2.5">Cant</th><th className="text-right p-2.5">Subtotal</th></tr></thead><tbody>{presuVer.items?.map((it,i)=><tr key={i} className="border-b text-xs"><td className="p-2.5">{i+1}</td><td className="p-2.5 font-semibold">{it.descripcion}</td><td className="p-2.5 text-center">{it.cantidad}</td><td className="p-2.5 text-right font-bold">${(Number(it.cantidad)*Number(it.precio_unitario)).toLocaleString('es-AR')}</td></tr>)}</tbody></table></div>
              <div className="flex justify-end mt-4"><div className="w-[280px] space-y-1 text-sm"><div className="flex justify-between text-base font-black text-[#1e315f] border-t pt-2"><span>TOTAL</span><span>${Number(presuVer.total).toLocaleString('es-AR')}</span></div></div></div>
              <div className="mt-6 bg-slate-50 border p-3 rounded-xl text-xs whitespace-pre-wrap">{presuVer.observaciones}</div>
              <div className="mt-10 grid grid-cols-2 gap-10 text-center text-xs"><div className="border-t pt-2 mt-12">Firma Profesional</div><div className="border-t pt-2 mt-12">Firma Paciente</div></div>
            </div>
          </div>
        </div>
      )}
      <style>{`@media print { .no-print{display:none !important} #print-area{padding:0} body *{visibility:hidden} #print-area, #print-area *{visibility:visible} #print-area{position:absolute;left:0;top:0;width:100%}}`}</style>
      <div className="bg-white p-2 rounded-2xl border flex gap-2 w-fit">
        <button onClick={()=>setTab('presupuestos')} className={`px-5 py-2.5 rounded-xl text-sm font-bold ${tab==='presupuestos'?'bg-[#1e315f] text-white shadow':'text-slate-500'}`}>📄 Presupuestos</button>
        <button onClick={()=>setTab('caja')} className={`px-5 py-2.5 rounded-xl text-sm font-bold ${tab==='caja'?'bg-[#1e315f] text-white shadow':'text-slate-500'}`}>💰 Caja Diaria</button>
      </div>

      {tab==='presupuestos' && (
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-2xl border flex flex-col sm:flex-row justify-between gap-3">
            <h2 className="font-black text-[#1e315f]">Presupuestos <span className="bg-slate-100 px-2 py-1 rounded-full text-xs ml-2">{presupuestos.length}</span></h2>
            <div className="flex gap-2"><input placeholder="🔍 Buscar..." value={busqPresu} onChange={e=>setBusqPresu(e.target.value)} className="border p-2.5 rounded-xl text-sm bg-slate-50"/><button onClick={()=>setShowPresu(!showPresu)} className="bg-[#1e315f] text-white px-5 py-2.5 rounded-xl text-sm font-bold">{showPresu?'✕ Cerrar':'＋ Nuevo'}</button></div>
          </div>
          {showPresu && (
            <form onSubmit={guardarPresupuesto} className="bg-white p-6 rounded-2xl border space-y-4">
              <div className="grid md:grid-cols-2 gap-3"><div><label className="text-[11px] font-bold">Paciente *</label><select value={form.paciente_id} onChange={e=>setForm({...form,paciente_id:e.target.value})} className="w-full border p-2.5 rounded-xl text-sm mt-1"><option value="">Seleccionar...</option>{pacientes.map(p=><option key={p.id} value={p.id}>{p.apellido} {p.nombres}</option>)}</select></div><div><label className="text-[11px] font-bold">Estado</label><select value={form.estado} onChange={e=>setForm({...form,estado:e.target.value})} className="w-full border p-2.5 rounded-xl text-sm mt-1"><option value="borrador">Borrador</option><option value="enviado">Enviado</option><option value="aprobado">Aprobado</option></select></div></div>
              <div className="space-y-2">
                <div className="flex gap-1.5 flex-wrap">{TRATAMIENTOS_BASE.map(t=><button key={t.desc} type="button" onClick={()=>setItems([...items,{ descripcion:t.desc, cantidad:1, precio_unitario:t.precio }])} className="text-[10px] bg-slate-50 border px-2.5 py-1.5 rounded-full hover:bg-[#1e315f] hover:text-white">+ {t.desc}</button>)}</div>
                {items.map((it, idx)=>(<div key={idx} className="grid grid-cols-[1fr_70px_110px_40px] gap-2"><input placeholder="Descripción" value={it.descripcion} onChange={e=>{ const n=[...items]; n[idx].descripcion=e.target.value; setItems(n)}} className="border p-2 rounded-xl text-sm"/><input type="number" value={it.cantidad} onChange={e=>{ const n=[...items]; n[idx].cantidad=e.target.value; setItems(n)}} className="border p-2 rounded-xl text-sm"/><input type="number" value={it.precio_unitario} onChange={e=>{ const n=[...items]; n[idx].precio_unitario=e.target.value; setItems(n)}} className="border p-2 rounded-xl text-sm"/><button type="button" onClick={()=>setItems(items.filter((_,i)=>i!==idx))} className="bg-red-50 text-red-600 rounded-xl">✕</button></div>))}
                <button type="button" onClick={()=>setItems([...items,{descripcion:'',cantidad:1,precio_unitario:0}])} className="text-xs bg-slate-100 px-3 py-1.5 rounded-xl font-bold">+ Agregar fila</button>
              </div>
              <div className="grid grid-cols-3 gap-3 bg-slate-50 p-4 rounded-2xl border"><div><div className="text-[10px] font-bold text-slate-400">SUBTOTAL</div><div className="font-black">${subtotal.toLocaleString('es-AR')}</div></div><div><label className="text-[10px] font-bold">DESCUENTO</label><input type="number" value={form.descuento} onChange={e=>setForm({...form,descuento:e.target.value})} className="w-full border p-2 rounded-xl text-sm mt-1"/></div><div><div className="text-[10px] font-bold text-slate-400">TOTAL</div><div className="font-black text-[#1e315f] text-lg">${total.toLocaleString('es-AR')}</div></div></div>
              <div><label className="text-[11px] font-bold">Observaciones</label><textarea value={form.observaciones} onChange={e=>setForm({...form,observaciones:e.target.value})} className="w-full border p-2.5 rounded-xl text-sm mt-1" placeholder="Forma de pago, validez..."/></div>
              <button className="w-full bg-[#1e315f] text-white p-3 rounded-xl font-bold">💾 Guardar Presupuesto</button>
            </form>
          )}
          <div className="grid gap-2">
            {presupuestosFiltrados.map(pr=>{
              const yaCobrado = cobradosIds.has(pr.id)
              return (
                <div key={pr.id} className="bg-white p-4 rounded-2xl border flex justify-between gap-3">
                  <div className="flex-1 cursor-pointer" onClick={()=>setPresuVer(pr)}><div className="font-bold text-sm">{pr.numero} - {pr.pacientes?.apellido} {pr.pacientes?.nombres} <span className={`ml-2 text-[10px] px-2 py-0.5 rounded-full text-white ${pr.estado==='aprobado'?'bg-emerald-600':pr.estado==='enviado'?'bg-blue-600':'bg-slate-400'}`}>{pr.estado} {yaCobrado && '• COBRADO'}</span></div><div className="text-xs text-slate-500">{new Date(pr.created_at).toLocaleDateString('es-AR')} • ${Number(pr.total).toLocaleString('es-AR')}</div></div>
                  <div className="flex gap-1"><button onClick={()=>setPresuVer(pr)} className="text-[11px] bg-slate-900 text-white px-3 py-1.5 rounded-xl font-bold">Ver</button><button onClick={()=>enviarWhatsApp(pr)} className="text-[11px] bg-[#25D366] text-white px-3 py-1.5 rounded-xl font-bold">WhatsApp</button><button disabled={yaCobrado} onClick={()=>setModalCobro({ presu: pr, metodo:'efectivo' })} className={`text-[11px] px-3 py-1.5 rounded-xl font-bold ${yaCobrado?'bg-slate-100 text-slate-400':'bg-emerald-600 text-white'}`}>{yaCobrado?'✓':'Cobrar'}</button></div>
                </div>
              )
            })}
          </div>
        </div>
      )}
      {tab==='caja' && (
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-2xl border"><div className="flex justify-between"><h2 className="font-black text-[#1e315f]">Caja del día</h2><input type="date" value={filtroFecha} onChange={e=>setFiltroFecha(e.target.value)} className="border p-2 rounded-xl text-sm"/></div><div className="grid grid-cols-3 gap-3 mt-4"><div className="bg-emerald-50 border p-4 rounded-2xl"><div className="text-[10px] font-bold text-emerald-700">INGRESOS</div><div className="font-black text-emerald-700 text-xl">${ingresosDia.toLocaleString('es-AR')}</div></div><div className="bg-red-50 border p-4 rounded-2xl"><div className="text-[10px] font-bold text-red-700">EGRESOS</div><div className="font-black text-red-700 text-xl">${egresosDia.toLocaleString('es-AR')}</div></div><div className="bg-[#1e315f] p-4 rounded-2xl text-white"><div className="text-[10px] opacity-70">BALANCE</div><div className="font-black text-xl">${(ingresosDia-egresosDia).toLocaleString('es-AR')}</div></div></div><div className="mt-2 text-[10px] text-slate-400">Incluye pagos de Cuenta Corriente</div></div>
          <form onSubmit={guardarMovimiento} className="bg-white p-5 rounded-2xl border grid md:grid-cols-5 gap-2"><select value={formCaja.tipo} onChange={e=>setFormCaja({...formCaja,tipo:e.target.value})} className="border p-2.5 rounded-xl text-sm"><option value="ingreso">Ingreso</option><option value="egreso">Egreso</option></select><input placeholder="Concepto" value={formCaja.concepto} onChange={e=>setFormCaja({...formCaja,concepto:e.target.value})} required className="border p-2.5 rounded-xl text-sm md:col-span-2"/><input type="number" placeholder="Monto" value={formCaja.monto} onChange={e=>setFormCaja({...formCaja,monto:e.target.value})} required className="border p-2.5 rounded-xl text-sm"/><button className="bg-[#1e315f] text-white rounded-xl font-bold text-sm">＋</button></form>
          <div className="bg-white rounded-2xl border overflow-hidden">{balanceDia.map(m=>(<div key={m.id} className="p-3 border-b flex justify-between text-sm"><div><span className={m.tipo==='ingreso'?'text-emerald-600 font-bold':'text-red-600 font-bold'}>{m.tipo==='ingreso'?'+':'-'} ${Number(m.monto).toLocaleString('es-AR')}</span> • {m.concepto} {m.es_cuenta && <span className="text-[9px] bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded-full">CUENTA</span>}</div><div className="text-[11px] text-slate-400">{m.metodo_pago}</div></div>))}</div>
        </div>
      )}
    </div>
  )
}

function ConfigTabs({ configHorarios, setConfigHorarios }) {
  const [subTab, setSubTab] = useState('horarios')
  return (
    <div className="space-y-4">
      <div className="bg-white p-2 rounded-2xl border flex gap-2 w-fit">
        <button onClick={()=>setSubTab('horarios')} className={`px-5 py-2.5 rounded-xl text-sm font-bold transition ${subTab==='horarios' ? 'bg-[#1e315f] text-white shadow' : 'text-slate-500 hover:bg-slate-100'}`}>🕒 Horarios</button>
        <button onClick={()=>setSubTab('usuarios')} className={`px-5 py-2.5 rounded-xl text-sm font-bold transition ${subTab==='usuarios' ? 'bg-[#1e315f] text-white shadow' : 'text-slate-500 hover:bg-slate-100'}`}>👤 Usuarios</button>
      </div>
      {subTab==='horarios' ? <ConfigHorariosPro onConfigChange={setConfigHorarios} /> : <AdminUsuarios />}
    </div>
  )
}

function LayoutPro({ tab, setTab, onLogout, children, turnosHoy, perfil }) {
  const [open, setOpen] = useState(false)
  const [toast, setToast] = useState(null)
  useEffect(()=>{ if(toast){ const t=setTimeout(()=>setToast(null),2500); return ()=>clearTimeout(t)} },[toast])
  const copiarLink = () => {
    navigator.clipboard.writeText(window.location.origin+'?reserva=1');
    setToast('Link de reservas copiado al portapapeles. ¡Pegalo en WhatsApp!')
  }
  const MenuItem = ({ id, label, count, icon }) => (
    <button onClick={()=>{setTab(id); setOpen(false)}} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition text-left ${tab===id? 'bg-[#1e315f] text-white shadow-lg' : 'text-slate-500 hover:bg-slate-100 hover:text-[#1e315f]'}`}>
      <span className="text-[18px]">{icon}</span><span className="flex-1">{label}</span>{count>0 && <span className={`text-[10px] px-2 py-0.5 rounded-full ${tab===id?'bg-white/20':'bg-slate-200'}`}>{count}</span>}
    </button>
  )
  const role = perfil?.rol || perfil?.role || 'admin'
  const esAdmin = role === 'admin'
  const nombreCompleto = perfil?.nombre ? `${perfil.nombre} ${perfil.apellido || ''}`.trim().toUpperCase() : (perfil?.email?.split('@')[0].toUpperCase() || 'ADMIN')
  const iniciales = perfil?.nombre ? `${perfil.nombre[0]}${perfil.apellido?.[0]||''}`.toUpperCase() : perfil?.email ? perfil.email[0].toUpperCase()+'D' : 'AD'
  
  return (
    <div className="min-h-screen bg-[#f6f7f9] flex">
      {toast && (<div className="fixed top-4 right-4 z-[999]"><div className="bg-[#1e315f] text-white px-5 py-4 rounded-2xl shadow-2xl flex items-center gap-3"><span>✅</span><div className="text-sm"><div className="font-bold">¡Listo!</div><div className="text-xs opacity-90">{toast}</div></div><button onClick={()=>setToast(null)} className="ml-2 opacity-60">✕</button></div></div>)}

      {/* MOBILE MENU */}
      {open && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="absolute inset-0 bg-black/40" onClick={()=>setOpen(false)}></div>
          <div className="relative w-[280px] bg-white h-full flex flex-col">
            <div className="p-6 border-b">
              <img src="/logo-bdr.png" alt="BdR" className="h-8 w-auto" />
              <div className="mt-4 flex items-center gap-3 bg-slate-50 p-3 rounded-xl border">
                <div className="w-10 h-10 rounded-xl bg-[#1e315f] text-white flex items-center justify-center font-black text-xs overflow-hidden shrink-0">
                  {perfil?.avatar_url ? <img src={perfil.avatar_url} className="w-full h-full object-cover"/> : iniciales}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-black text-[#1e315f] truncate">{nombreCompleto}</div>
                  <div className="text-[10px] text-slate-500 truncate uppercase font-bold">{role} {perfil?.matricula && `• MP ${perfil.matricula}`}</div>
                </div>
              </div>
            </div>
            <nav className="flex-1 p-4 space-y-1"><MenuItem id="dashboard" label="Dashboard" icon="📊" /><MenuItem id="agenda" label="Agenda y Turnos" icon="📅" count={turnosHoy} /><MenuItem id="pacientes" label="Pacientes" icon="👥" /><MenuItem id="caja" label="Caja y Presupuestos" icon="💰" />{esAdmin && <MenuItem id="config" label="Configuración" icon="⚙️" />}</nav>
          </div>
        </div>
      )}

      <aside className="hidden lg:flex w-[280px] bg-white border-r flex-col fixed h-screen z-20">
        <div className="p-6 border-b"><img src="/logo-bdr.png" alt="BdR" className="h-10 w-auto object-contain" /><p className="text-[10px] tracking-widest text-slate-400 mt-2 font-bold">CONSULTORIO ODONTOLOGICO</p>
          <div className="mt-4 flex items-center gap-3 bg-slate-50 p-3 rounded-xl border">
            <div className="w-10 h-10 rounded-xl bg-[#1e315f] text-white flex items-center justify-center font-black text-xs overflow-hidden shrink-0">
              {perfil?.avatar_url ? <img src={perfil.avatar_url} className="w-full h-full object-cover"/> : iniciales}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-black text-[#1e315f] truncate">{nombreCompleto}</div>
              <div className="text-[10px] text-slate-500 truncate uppercase font-bold">{role} {perfil?.matricula && `• MP ${perfil.matricula}`}</div>
            </div>
          </div>
        </div>
        <nav className="flex-1 p-4 space-y-1"><MenuItem id="dashboard" label="Dashboard" icon="📊" /><MenuItem id="agenda" label="Agenda y Turnos" icon="📅" count={turnosHoy} /><MenuItem id="pacientes" label="Pacientes" icon="👥" /><MenuItem id="caja" label="Caja y Presupuestos" icon="💰" />{esAdmin && <MenuItem id="config" label="Configuración" icon="⚙️" />}</nav>
        <div className="p-4 border-t space-y-3"><div className="bg-[#1e315f] rounded-2xl p-4 text-white"><p className="text-xs font-bold">Link de Reservas Online</p><p className="text-[10px] text-slate-300 mt-1 truncate">{window.location.origin}?reserva=1</p><button onClick={copiarLink} className="mt-3 w-full bg-white text-[#1e315f] text-xs font-bold py-2 rounded-xl hover:bg-slate-100">Copiar Link</button></div></div>
              </aside>
      <div className="flex-1 lg:ml-[280px] flex flex-col min-h-screen">
        <header className="h-[64px] bg-white border-b flex items-center justify-between px-4 lg:px-8 sticky top-0 z-30">
          <div className="flex items-center gap-3"><button onClick={()=>setOpen(true)} className="lg:hidden p-2 bg-slate-100 rounded-xl">☰</button><h2 className="font-bold text-[#1e315f] capitalize">{tab}</h2></div>
          <div className="flex items-center gap-3">
            {/* PERFIL EN HEADER - AHORA SI MUESTRA FOTO + NOMBRE */}
            <div className="hidden sm:flex items-center gap-2.5 bg-slate-50 border px-3 py-1.5 rounded-xl shadow-sm">
              <div className="w-9 h-9 rounded-lg bg-[#1e315f] text-white flex items-center justify-center font-black text-[11px] overflow-hidden border">
                {perfil?.avatar_url ? <img src={perfil.avatar_url} className="w-full h-full object-cover"/> : iniciales}
              </div>
              <div className="text-left leading-tight">
                <div className="text-xs font-black text-[#1e315f]">{nombreCompleto}</div>
                <div className="text-[10px] text-slate-500 font-bold uppercase">{role} {perfil?.matricula ? `• MP ${perfil.matricula}` : ''}</div>
              </div>
            </div>
            <button onClick={onLogout} className="text-xs bg-slate-100 px-3 py-2 rounded-xl font-bold hover:bg-slate-200">Salir</button>
          </div>
        </header>
        <main className="flex-1 p-4 lg:p-8">{children}</main>
      </div>
    </div>
  )
}

export default function App() {
  const params = new URLSearchParams(window.location.search)
  if(params.get('reserva') === '1') return <ReservaOnline />
  const [session, setSession] = useState(null)
  const [perfil, setPerfil] = useState(null)
  const [loadingSession, setLoadingSession] = useState(true)
  const [pacientes, setPacientes] = useState([])
  const [turnos, setTurnos] = useState([])
  const [pacienteSel, setPacienteSel] = useState(null)
  const [busqueda, setBusqueda] = useState('')
  const [tabAdmin, setTabAdmin] = useState('pacientes')
  const [fechaAgenda, setFechaAgenda] = useState(new Date().toLocaleDateString('en-CA'))
  const [form, setForm] = useState(FORM_VACIO)
  const [configHorarios, setConfigHorarios] = useState(null)
  const [toastPaciente, setToastPaciente] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)

  useEffect(()=>{ if(toastPaciente){ const t=setTimeout(()=>setToastPaciente(null),4000); return ()=>clearTimeout(t)} },[toastPaciente])

  useEffect(()=>{ 
    const init = async () => {
      try {
        const { data } = await supabase.auth.getSession()
        setSession(data.session)
        if(data.session) await cargarPerfil(data.session.user.id, data.session.user.email)
      } catch {} finally { setLoadingSession(false) }
    }
    init()
  },[])

  useEffect(()=>{ if(session){ cargarPacientes(); cargarTurnos(); cargarConfigHorarios(); } },[session])
  
  const cargarPerfil = async (userId, userEmail) => {
    try {
      let perfilFinal = null
      const { data: p1 } = await supabase.from('perfiles').select('*').eq('id', userId).maybeSingle()
      if(p1) perfilFinal = p1
      if(!perfilFinal && userEmail){
        const { data: pByEmail } = await supabase.from('perfiles').select('*').ilike('email', userEmail).maybeSingle()
        if(pByEmail) perfilFinal = pByEmail
      }
      const { data: old1 } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
      const { data: oldByEmail } = userEmail ? await supabase.from('profiles').select('*').ilike('email', userEmail).maybeSingle() : { data: null }
      const old = old1 || oldByEmail
      if(perfilFinal && old){
        perfilFinal = {
          ...old,
          ...perfilFinal,
          nombre: perfilFinal.nombre || old.nombre || '',
          apellido: perfilFinal.apellido || old.apellido || '',
          avatar_url: perfilFinal.avatar_url || old.avatar_url || null,
          telefono: perfilFinal.telefono || old.telefono || '',
          matricula: perfilFinal.matricula || old.matricula || '',
          rol: perfilFinal.rol || old.role || old.rol || 'admin',
          role: perfilFinal.rol || old.role || old.rol || 'admin',
        }
      } else if(!perfilFinal && old){
        perfilFinal = { ...old, rol: old.role || old.rol, role: old.role || old.rol }
      }
      if(perfilFinal){
        setPerfil({ ...perfilFinal, role: perfilFinal.rol || perfilFinal.role, rol: perfilFinal.rol || perfilFinal.role })
        return
      }
      setPerfil({role:'admin', rol:'admin', email: userEmail || 'admin@bdr.com', nombre:'', apellido:''})
    } catch (e) {
      console.log('Error perfil', e)
      setPerfil({role:'admin', rol:'admin', email: userEmail || 'admin@bdr.com'})
    }
  }

  const cargarPacientes = async () => { const { data } = await supabase.from('pacientes').select('*').order('apellido'); if(data) setPacientes(data) }
  const cargarTurnos = async () => { const { data } = await supabase.from('turnos').select('*, pacientes(apellido,nombres,telefono,obra_social)').order('fecha').order('hora'); if(data) setTurnos(data) }
  const cargarConfigHorarios = async () => {
    try {
      const { data } = await supabase.from('configuracion_horarios').select('config').eq('id',1).single()
      if(data?.config) setConfigHorarios(data.config)
    } catch {}
  }

  const guardarPaciente = async (e) => {
    e.preventDefault()
    const dataGuardar = {
      ...form, 
      obra_social: (form.obra_social || '').trim() ? form.obra_social.trim().toUpperCase() : 'PARTICULAR', 
      apellido: (form.apellido || '').toUpperCase(), 
      nombres: (form.nombres || '').toUpperCase(), 
      localidad: (form.localidad || '').toUpperCase(),
      provincia: (form.provincia || '').toUpperCase() || 'CORRIENTES'
    }
    const { data, error } = await supabase.from('pacientes').insert([dataGuardar]).select().single()
    if(error){ alert(error.message); return }
    if(data){
      setPacientes([...pacientes,data].sort((a,b)=>a.apellido.localeCompare(b.apellido)))
      setForm(FORM_VACIO)
      setToastPaciente(`✅ Paciente ${data.apellido} ${data.nombres} guardado con éxito`)
    }
  }

  const pedirEliminar = (id, nombreCompleto) => {
    if(perfil?.role !== 'admin' && perfil?.rol !== 'admin'){ alert('Solo ADMIN puede eliminar'); return }
    const countTurnos = turnos.filter(t=>t.paciente_id===id).length
    setConfirmDelete({ id, nombre: nombreCompleto, countTurnos })
  }

  const confirmarEliminar = async () => {
    if(!confirmDelete) return
    const { error } = await supabase.from('pacientes').delete().eq('id', confirmDelete.id)
    if(error){ alert(error.message); return }
    setPacientes(pacientes.filter(p=>p.id !== confirmDelete.id))
    setToastPaciente(`🗑️ Paciente ${confirmDelete.nombre} eliminado`)
    setConfirmDelete(null)
  }

  if(loadingSession) return <div className="min-h-screen flex items-center justify-center bg-white text-[#1e315f] font-bold">Cargando BdR...</div>
  if(!session) return <LoginPro onLogin={async (user)=>{setSession({user}); await cargarPerfil(user.id, user.email)}} />

  if(pacienteSel){
    return (
      <div className="min-h-screen bg-[#f6f7f9]">
        {toastPaciente && <div className="fixed top-5 right-5 z-[9999]"><div className="bg-[#1e315f] text-white px-6 py-3 rounded-2xl shadow-2xl text-sm font-bold border-2 border-white">{toastPaciente}</div></div>}
        <div className="max-w-7xl mx-auto p-4">
          <FichaPacientePro 
            paciente={pacienteSel} perfil={perfil} 
            onVolver={()=>{setPacienteSel(null); cargarPacientes()}} 
            onUpdatePaciente={(nuevo)=>{
              setPacienteSel(nuevo)
              setToastPaciente(`✅ Paciente ${nuevo.apellido} ${nuevo.nombres} modificado con éxito`)
            }} 
          />
        </div>
      </div>
    )
  }

  const pacientesFiltrados = pacientes.filter(p=> `${p.apellido} ${p.nombres} ${p.dni} ${p.localidad} ${p.telefono}`.toLowerCase().includes(busqueda.toLowerCase()))

  return (
    <LayoutPro tab={tabAdmin} setTab={setTabAdmin} perfil={perfil} onLogout={async()=>{await supabase.auth.signOut(); setSession(null); setPerfil(null)}} turnosHoy={turnos.filter(t=>t.fecha===fechaAgenda).length}>
      
      {toastPaciente && (
        <div className="fixed top-24 right-6 z-[9999]">
          <div className="bg-[#1e315f] text-white px-7 py-4 rounded-2xl shadow-[0_10px_40px_rgba(0,0,0,0.3)] flex items-center gap-3 border-2 border-white">
            <span className="text-sm font-black">{toastPaciente}</span>
            <button onClick={()=>setToastPaciente(null)} className="ml-2 bg-white/20 w-6 h-6 rounded-full text-xs">✕</button>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-[#1e315f]/40 backdrop-blur-sm" onClick={()=>setConfirmDelete(null)}></div>
          <div className="relative bg-white rounded-[24px] shadow-2xl max-w-md w-full p-7 border">
            <div className="w-12 h-12 bg-red-50 rounded-full flex items-center justify-center text-xl mb-4">🗑️</div>
            <h3 className="font-black text-[#1e315f] text-lg">¿Eliminar paciente?</h3>
            <p className="text-sm text-slate-600 mt-2">¿Seguro que querés eliminar a <b className="text-[#1e315f]">{confirmDelete.nombre}</b>?</p>
            {confirmDelete.countTurnos>0 && (
              <div className="mt-3 bg-red-50 border border-red-100 text-red-700 text-xs p-3 rounded-xl">
                ⚠️ Tiene <b>{confirmDelete.countTurnos} turno(s)</b>. Se borrarán también.
              </div>
            )}
            <div className="flex gap-3 mt-6">
              <button onClick={()=>setConfirmDelete(null)} className="flex-1 bg-slate-100 text-slate-700 p-3 rounded-xl font-bold text-sm">Cancelar</button>
              <button onClick={confirmarEliminar} className="flex-1 bg-red-600 text-white p-3 rounded-xl font-bold text-sm">Eliminar</button>
            </div>
          </div>
        </div>
      )}

      {tabAdmin==='pacientes' && (
        <div className="grid lg:grid-cols-[400px_1fr] gap-6">
          <div className="bg-white p-6 rounded-2xl shadow-sm border h-fit lg:sticky lg:top-[88px]">
            <h2 className="font-black mb-5 text-[#1e315f] text-[17px] flex items-center gap-2">⊕ Nuevo Paciente</h2>
            <form onSubmit={guardarPaciente} className="space-y-5">
              <div>
                <p className="text-[10px] font-black text-slate-400 tracking-widest mb-2">DATOS PERSONALES</p>
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <div><label className="text-[11px] font-bold ml-1 text-slate-600">Apellido *</label><input required value={form.apellido} onChange={e=>setForm({...form, apellido:e.target.value})} className="w-full border border-slate-200 p-2.5 rounded-xl text-sm bg-slate-50 focus:bg-white outline-none"/></div>
                    <div><label className="text-[11px] font-bold ml-1 text-slate-600">Nombres *</label><input required value={form.nombres} onChange={e=>setForm({...form, nombres:e.target.value})} className="w-full border border-slate-200 p-2.5 rounded-xl text-sm bg-slate-50 focus:bg-white outline-none"/></div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div><label className="text-[11px] font-bold ml-1 text-slate-600">DNI *</label><input required value={form.dni} onChange={e=>setForm({...form, dni:e.target.value})} className="w-full border border-slate-200 p-2.5 rounded-xl text-sm bg-slate-50 focus:bg-white outline-none"/></div>
                    <div><label className="text-[11px] font-bold ml-1 text-slate-600">Nacimiento</label><input type="date" value={form.fecha_nacimiento} onChange={e=>setForm({...form, fecha_nacimiento:e.target.value})} className="w-full border border-slate-200 p-2.5 rounded-xl text-sm bg-slate-50 focus:bg-white outline-none"/></div>
                  </div>
                </div>
              </div>
              <div>
                <p className="text-[10px] font-black text-slate-400 tracking-widest mb-2">DOMICILIO</p>
                <div className="space-y-2.5">
                  <div><label className="text-[11px] font-bold ml-1 text-slate-600">Dirección *</label><input required value={form.direccion} onChange={e=>setForm({...form, direccion:e.target.value})} className="w-full border border-slate-200 p-2.5 rounded-xl text-sm bg-slate-50 focus:bg-white outline-none"/></div>
                  <div className="grid grid-cols-2 gap-2">
                    <div><label className="text-[11px] font-bold ml-1 text-slate-600">Localidad *</label><input required value={form.localidad} onChange={e=>setForm({...form, localidad:e.target.value})} className="w-full border border-slate-200 p-2.5 rounded-xl text-sm bg-slate-50 focus:bg-white outline-none"/></div>
                    <div><label className="text-[11px] font-bold ml-1 text-slate-600">Provincia</label><input value={form.provincia} onChange={e=>setForm({...form, provincia:e.target.value})} placeholder="CORRIENTES" className="w-full border border-slate-200 p-2.5 rounded-xl text-sm bg-slate-50 focus:bg-white outline-none"/></div>
                  </div>
                </div>
              </div>
              <div>
                <p className="text-[10px] font-black text-slate-400 tracking-widest mb-2">CONTACTO</p>
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <div><label className="text-[11px] font-bold ml-1 text-slate-600">Teléfono *</label><input required value={form.telefono} onChange={e=>setForm({...form, telefono:e.target.value})} className="w-full border border-slate-200 p-2.5 rounded-xl text-sm bg-slate-50 focus:bg-white outline-none"/></div>
                    <div><label className="text-[11px] font-bold ml-1 text-slate-600">Tel 2</label><input value={form.telefono2} onChange={e=>setForm({...form, telefono2:e.target.value})} className="w-full border border-slate-200 p-2.5 rounded-xl text-sm bg-slate-50 focus:bg-white outline-none"/></div>
                  </div>
                  <div><label className="text-[11px] font-bold ml-1 text-slate-600">Email</label><input type="email" value={form.email} onChange={e=>setForm({...form, email:e.target.value})} className="w-full border border-slate-200 p-2.5 rounded-xl text-sm bg-slate-50 focus:bg-white outline-none"/></div>
                </div>
              </div>
              <div>
                <p className="text-[10px] font-black text-slate-400 tracking-widest mb-2">COBERTURA</p>
                <div className="space-y-2.5">
                  <div><label className="text-[11px] font-bold ml-1 text-slate-600">Obra Social</label><input value={form.obra_social} onChange={e=>setForm({...form, obra_social:e.target.value})} className="w-full border border-slate-200 p-2.5 rounded-xl text-sm bg-slate-50 focus:bg-white outline-none"/></div>
                  <div className="grid grid-cols-2 gap-2">
                    <div><label className="text-[11px] font-bold ml-1 text-slate-600">Plan</label><input value={form.obra_social_plan} onChange={e=>setForm({...form, obra_social_plan:e.target.value})} className="w-full border border-slate-200 p-2.5 rounded-xl text-sm bg-slate-50 focus:bg-white outline-none"/></div>
                    <div><label className="text-[11px] font-bold ml-1 text-slate-600">Afiliado N°</label><input value={form.afiliado_numero} onChange={e=>setForm({...form, afiliado_numero:e.target.value})} className="w-full border border-slate-200 p-2.5 rounded-xl text-sm bg-slate-50 focus:bg-white outline-none"/></div>
                  </div>
                  <div><label className="text-[11px] font-bold ml-1 text-slate-600">Observaciones</label><textarea value={form.observaciones} onChange={e=>setForm({...form, observaciones:e.target.value})} className="w-full border border-slate-200 p-2.5 rounded-xl text-sm h-20 bg-slate-50 focus:bg-white outline-none"></textarea></div>
                </div>
              </div>
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={()=>setForm(FORM_VACIO)} className="flex-1 border border-slate-200 p-3 rounded-xl font-bold text-sm">Limpiar</button>
                <button className="flex-[2] bg-[#1e315f] text-white p-3 rounded-xl font-bold text-sm">+ Guardar Paciente</button>
              </div>
            </form>
          </div>

          <div className="bg-white p-5 rounded-2xl shadow-sm border">
            <div className="flex flex-col sm:flex-row justify-between gap-3 items-start sm:items-center mb-5">
              <h2 className="font-black text-[#1e315f] text-lg">Pacientes <span className="text-sm font-normal text-slate-400 ml-2 bg-slate-100 px-2 py-1 rounded-full">{pacientesFiltrados.length}</span></h2>
              <input placeholder="🔍 Buscar por nombre, DNI o localidad..." value={busqueda} onChange={e=>setBusqueda(e.target.value)} className="border border-slate-200 p-2.5 rounded-xl text-sm w-full sm:w-[340px] bg-slate-50 focus:bg-white outline-none"/>
            </div>
            <div className="space-y-2 max-h-[85vh] overflow-auto pr-1">
              {pacientesFiltrados.map(p=>{
                const ini = (p.apellido?.[0]||'')+(p.nombres?.[0]||'')
                return (
                  <div key={p.id} className="border border-slate-100 p-3.5 rounded-xl flex items-center gap-3 hover:bg-slate-50 transition group hover:border-slate-200">
                    <div className="w-10 h-10 rounded-full bg-[#1e315f] text-white flex items-center justify-center font-black text-[12px] shrink-0">{ini.toUpperCase()}</div>
                    <div onClick={()=>setPacienteSel(p)} className="cursor-pointer flex-1 min-w-0">
                      <div className="font-bold text-sm text-[#1e315f] truncate">{p.apellido} {p.nombres}</div>
                      <div className="text-[12px] text-slate-500 truncate">DNI {p.dni} • {p.localidad} {p.provincia? `- ${p.provincia}`:''} • {p.telefono}</div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button onClick={()=>setPacienteSel(p)} className="text-xs bg-[#1e315f] text-white px-4 py-2 rounded-xl font-bold group-hover:shadow">Abrir Ficha</button>
                      {(perfil?.role==='admin' || perfil?.rol==='admin') && <button onClick={()=>pedirEliminar(p.id, `${p.apellido} ${p.nombres}`)} title="Eliminar" className="text-xs bg-red-50 text-red-600 border border-red-100 px-2.5 py-2 rounded-xl font-bold hover:bg-red-100">🗑️</button>}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {tabAdmin==='agenda' && <AgendaPro turnos={turnos} pacientes={pacientes} fechaAgenda={fechaAgenda} setFechaAgenda={setFechaAgenda} onRefresh={cargarTurnos} onVerPaciente={(id)=>{ const p=pacientes.find(x=>x.id===id); if(p) setPacienteSel(p) }} configExterna={configHorarios} />}
      {tabAdmin==='config' && ((perfil?.role === 'admin' || perfil?.rol === 'admin') ? <ConfigTabs configHorarios={configHorarios} setConfigHorarios={setConfigHorarios} /> : <div className="bg-white p-10 rounded-2xl text-center"><div className="text-4xl">🔒</div><p className="font-bold mt-2">Acceso solo para Admin</p></div>)}
      {tabAdmin==='caja' && <CajaPresupuestosPro pacientes={pacientes} />}
      {tabAdmin==='dashboard' && <DashboardHome turnos={turnos} pacientes={pacientes} setTab={setTabAdmin} setFechaAgenda={setFechaAgenda} />}
    </LayoutPro>
  )
}