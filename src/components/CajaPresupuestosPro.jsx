function CajaPresupuestosPro({ pacientes }){
  const [tab, setTab] = useState('presupuestos')
  const [presupuestos, setPresupuestos] = useState([])
  const [caja, setCaja] = useState([])
  const [showPresu, setShowPresu] = useState(false)
  const [filtroFecha, setFiltroFecha] = useState(new Date().toISOString().slice(0,10))
  const [form, setForm] = useState({ paciente_id:'', descuento:0, observaciones:'', estado:'borrador', validez:'15', plan:'', forma_pago:'Contado - Transferencia - Efectivo' })
  const [items, setItems] = useState([{ descripcion:'', cantidad:1, precio_unitario:0 }])
  const [formCaja, setFormCaja] = useState({ tipo:'ingreso', concepto:'', monto:'', metodo_pago:'efectivo', paciente_id:'' })
  const [busqPresu, setBusqPresu] = useState('')
  const [modalCobro, setModalCobro] = useState(null)
  const [presuVer, setPresuVer] = useState(null) // Para ver/imprimir
  const [cobradosIds, setCobradosIds] = useState(new Set())

  useEffect(()=>{ cargarTodo() },[])
  const cargarTodo = async ()=>{
    const { data: p } = await supabase.from('presupuestos').select('*, pacientes(*)').order('created_at',{ascending:false})
    if(p) setPresupuestos(p)
    const { data: c } = await supabase.from('caja_movimientos').select('*, pacientes(apellido,nombres)').order('fecha',{ascending:false}).order('created_at',{ascending:false})
    if(c){ setCaja(c); setCobradosIds(new Set(c.filter(x=>x.presupuesto_id).map(x=>x.presupuesto_id))) }
  }

  const subtotal = items.reduce((s,i)=> s + (Number(i.cantidad||0)*Number(i.precio_unitario||0)),0)
  const total = subtotal - Number(form.descuento||0)

  const guardarPresupuesto = async (e)=>{
    e.preventDefault()
    if(!form.paciente_id) return alert('Elegí paciente')
    const numero = `PRES-${Date.now().toString().slice(-6)}`
    const { error } = await supabase.from('presupuestos').insert([{ 
      paciente_id: form.paciente_id, numero, items, subtotal, descuento: form.descuento, total, 
      estado: form.estado, observaciones: `${form.observaciones}\n\nPLAN: ${form.plan}\nFORMA PAGO: ${form.forma_pago}\nVALIDEZ: ${form.validez} días`
    }])
    if(error) alert(error.message)
    else { setShowPresu(false); setForm({ paciente_id:'', descuento:0, observaciones:'', estado:'borrador', validez:'15', plan:'', forma_pago:'Contado - Transferencia - Efectivo' }); setItems([{ descripcion:'', cantidad:1, precio_unitario:0 }]); cargarTodo() }
  }

  const cambiarEstado = async (id, nuevo)=>{ await supabase.from('presupuestos').update({ estado: nuevo }).eq('id', id); cargarTodo(); if(presuVer?.id===id) setPresuVer({...presuVer, estado:nuevo}) }

  const confirmarCobroFinal = async ()=>{
    if(!modalCobro) return
    const presu = modalCobro.presu
    if(cobradosIds.has(presu.id)){ alert('Ya cobrado'); setModalCobro(null); return }
    await supabase.from('caja_movimientos').insert([{ tipo:'ingreso', concepto:`Cobro ${presu.numero} - ${presu.pacientes?.apellido}`, monto: presu.total, paciente_id: presu.paciente_id, presupuesto_id: presu.id, metodo_pago: modalCobro.metodo }])
    await supabase.from('presupuestos').update({ estado:'aprobado' }).eq('id', presu.id)
    setModalCobro(null); cargarTodo()
  }

  const guardarMovimiento = async (e)=>{
    e.preventDefault()
    const { error } = await supabase.from('caja_movimientos').insert([{ ...formCaja, monto: Number(formCaja.monto), fecha: filtroFecha, paciente_id: formCaja.paciente_id||null }])
    if(!error){ setFormCaja({ tipo:'ingreso', concepto:'', monto:'', metodo_pago:'efectivo', paciente_id:'' }); cargarTodo() }
  }

  // --- FUNCIONES NUEVAS PARA WHATSAPP E IMPRESION ---
  const textoWhatsApp = (pr)=>{
    const itemsTxt = pr.items?.map((it,i)=>`${i+1}. ${it.descripcion} x${it.cantidad} - $${Number(it.precio_unitario).toLocaleString('es-AR')}`).join('\n')
    return `*CONSULTORIO ODONTOLÓGICO BdR - PRESUPUESTO ${pr.numero}*\n\nHola ${pr.pacientes?.nombres} ${pr.pacientes?.apellido}! Te enviamos tu plan de tratamiento:\n\n${itemsTxt}\n\nSubtotal: $${Number(pr.subtotal).toLocaleString('es-AR')}\n${Number(pr.descuento)>0?`Descuento: -$${Number(pr.descuento).toLocaleString('es-AR')}\n`:''}*TOTAL: $${Number(pr.total).toLocaleString('es-AR')}*\n\n${pr.observaciones||''}\n\n¿Lo aprobás? Respondé con un ✅\nValidez 15 días.\nCorrientes - BdR 🦷`
  }

  const enviarWhatsApp = (pr)=>{
    const telefono = pr.pacientes?.telefono?.replace(/\D/g,'')
    const texto = encodeURIComponent(textoWhatsApp(pr))
    const url = telefono ? `https://wa.me/54${telefono}?text=${texto}` : `https://wa.me/?text=${texto}`
    window.open(url, '_blank')
    cambiarEstado(pr.id, 'enviado')
  }

  const imprimir = ()=>{
    window.print()
  }

  const presupuestosFiltrados = presupuestos.filter(pr => `${pr.numero} ${pr.pacientes?.apellido} ${pr.pacientes?.nombres}`.toLowerCase().includes(busqPresu.toLowerCase()))
  const balanceDia = caja.filter(c=>c.fecha===filtroFecha)
  const ingresosDia = balanceDia.filter(c=>c.tipo==='ingreso').reduce((s,c)=>s+Number(c.monto),0)
  const egresosDia = balanceDia.filter(c=>c.tipo==='egreso').reduce((s,c)=>s+Number(c.monto),0)

  return (
    <div className="space-y-5 max-w-6xl mx-auto">
      {/* MODAL COBRO LINDO */}
      {modalCobro && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-[#1e315f]/50 backdrop-blur-sm" onClick={()=>setModalCobro(null)}></div>
          <div className="relative bg-white rounded-[24px] shadow-2xl max-w-md w-full p-7 border"><div className="w-12 h-12 bg-emerald-50 rounded-full flex items-center justify-center text-xl mb-4">💰</div><h3 className="font-black text-[#1e315f] text-lg">¿Confirmar cobro?</h3><p className="text-sm text-slate-600 mt-2">Vas a registrar <b>${Number(modalCobro.presu.total).toLocaleString('es-AR')}</b> para <b>{modalCobro.presu.pacientes?.apellido}</b></p><div className="mt-4"><select value={modalCobro.metodo} onChange={e=>setModalCobro({...modalCobro, metodo:e.target.value})} className="w-full border p-2.5 rounded-xl text-sm"><option value="efectivo">Efectivo</option><option value="transferencia">Transferencia</option><option value="debito">Débito</option><option value="credito">Crédito</option><option value="obra_social">Obra Social</option></select></div><div className="flex gap-3 mt-6"><button onClick={()=>setModalCobro(null)} className="flex-1 bg-slate-100 p-3 rounded-xl font-bold text-sm">Cancelar</button><button onClick={confirmarCobroFinal} className="flex-1 bg-emerald-600 text-white p-3 rounded-xl font-bold text-sm">Sí, cobrar</button></div></div>
        </div>
      )}

      {/* MODAL VER / IMPRIMIR PRESUPUESTO - PLAN DE TRATAMIENTO */}
      {presuVer && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-2 sm:p-6 bg-black/50 backdrop-blur-sm overflow-auto">
          <div className="bg-white w-full max-w-[800px] rounded-[16px] shadow-2xl overflow-hidden my-6">
            <div className="no-print bg-slate-50 p-3 border-b flex justify-between items-center">
              <div className="font-bold text-sm">Vista previa - {presuVer.numero}</div>
              <div className="flex gap-2">
                <button onClick={()=>setPresuVer(null)} className="bg-white border px-4 py-1.5 rounded-xl text-sm font-bold">Cerrar</button>
                <button onClick={()=>enviarWhatsApp(presuVer)} className="bg-[#25D366] text-white px-4 py-1.5 rounded-xl text-sm font-bold">WhatsApp</button>
                <button onClick={imprimir} className="bg-[#1e315f] text-white px-4 py-1.5 rounded-xl text-sm font-bold">🖨️ Imprimir</button>
              </div>
            </div>
            
            {/* HOJA IMPRIMIBLE */}
            <div id="print-area" className="p-8 bg-white text-slate-800">
              <div className="flex justify-between items-start border-b-2 border-[#1e315f] pb-4">
                <div className="flex gap-3 items-center"><img src="/logo-bdr.png" alt="BdR" className="h-14 w-auto"/><div><div className="font-black text-[#1e315f] text-xl tracking-widest">BdR</div><div className="text-[10px] tracking-widest text-slate-500 font-bold">CONSULTORIO ODONTOLÓGICO</div></div></div>
                <div className="text-right"><div className="font-black text-[#1e315f] text-lg">PRESUPUESTO</div><div className="font-mono text-sm">{presuVer.numero}</div><div className="text-xs text-slate-500">{new Date(presuVer.created_at).toLocaleDateString('es-AR')} - Validez 15 días</div><div className={`mt-1 inline-block text-[10px] px-2 py-0.5 rounded-full text-white ${presuVer.estado==='aprobado'?'bg-emerald-600':presuVer.estado==='enviado'?'bg-blue-600':'bg-slate-400'}`}>{presuVer.estado.toUpperCase()}</div></div>
              </div>

              <div className="grid grid-cols-2 gap-6 mt-6 text-sm">
                <div><div className="text-[10px] font-black text-slate-400">PACIENTE</div><div className="font-bold text-base">{presuVer.pacientes?.apellido} {presuVer.pacientes?.nombres}</div><div className="text-xs text-slate-600">DNI: {presuVer.pacientes?.dni} • Tel: {presuVer.pacientes?.telefono}<br/>{presuVer.pacientes?.direccion} - {presuVer.pacientes?.localidad}<br/>OS: {presuVer.pacientes?.obra_social} {presuVer.pacientes?.obra_social_plan && `- ${presuVer.pacientes?.obra_social_plan}`}</div></div>
                <div className="text-right"><div className="text-[10px] font-black text-slate-400">DOCTOR / PROFESIONAL</div><div className="font-bold">Consultorio BdR</div><div className="text-xs text-slate-600">Corrientes, Capital<br/>Contacto: 3794-XXXXXX</div></div>
              </div>

              <div className="mt-6"><div className="text-[11px] font-black tracking-widest text-[#1e315f] mb-2">PLAN DE TRATAMIENTO PROPUESTO</div>
                <table className="w-full text-sm border rounded-xl overflow-hidden"><thead className="bg-[#1e315f] text-white text-[11px]"><tr><th className="text-left p-2.5 font-bold">#</th><th className="text-left p-2.5 font-bold">Tratamiento / Prestación</th><th className="text-center p-2.5 font-bold">Cant</th><th className="text-right p-2.5 font-bold">P. Unit</th><th className="text-right p-2.5 font-bold">Subtotal</th></tr></thead><tbody>{presuVer.items?.map((it,i)=><tr key={i} className="border-b text-xs"><td className="p-2.5">{i+1}</td><td className="p-2.5 font-semibold">{it.descripcion}</td><td className="p-2.5 text-center">{it.cantidad}</td><td className="p-2.5 text-right">${Number(it.precio_unitario).toLocaleString('es-AR')}</td><td className="p-2.5 text-right font-bold">${(Number(it.cantidad)*Number(it.precio_unitario)).toLocaleString('es-AR')}</td></tr>)}</tbody></table>
              </div>

              <div className="flex justify-end mt-4"><div className="w-[280px] space-y-1 text-sm"><div className="flex justify-between"><span className="text-slate-500">Subtotal</span><span className="font-bold">${Number(presuVer.subtotal).toLocaleString('es-AR')}</span></div>{Number(presuVer.descuento)>0 && <div className="flex justify-between text-emerald-600"><span>Descuento</span><span>-${Number(presuVer.descuento).toLocaleString('es-AR')}</span></div>}<div className="flex justify-between text-base font-black text-[#1e315f] border-t pt-2 mt-2"><span>TOTAL</span><span>${Number(presuVer.total).toLocaleString('es-AR')}</span></div></div></div>

              <div className="mt-6 bg-slate-50 border p-3 rounded-xl text-xs whitespace-pre-wrap">{presuVer.observaciones}</div>

              <div className="mt-10 grid grid-cols-2 gap-10 text-center text-xs">
                <div className="border-t pt-2 mt-12"><div className="font-bold">Firma y Aclaración Profesional</div><div className="text-[10px] text-slate-500">Sello / Matrícula</div></div>
                <div className="border-t pt-2 mt-12"><div className="font-bold">Firma Paciente - Acepto Presupuesto</div><div className="text-[10px] text-slate-500">Aclaración y DNI - Fecha: ___/___/___</div></div>
              </div>
              <div className="mt-6 text-[9px] text-slate-400 text-center">Presupuesto válido por 15 días. Los precios pueden variar según evolución clínica. Este documento no es factura.</div>
            </div>

            <div className="no-print p-3 bg-slate-50 border-t flex justify-end gap-2">
              <button onClick={()=>cambiarEstado(presuVer.id,'aprobado')} className="bg-emerald-600 text-white px-5 py-2 rounded-xl text-sm font-bold">✅ Marcar Aprobado</button>
              <button onClick={()=>setModalCobro({ presu: presuVer, metodo:'efectivo' })} disabled={cobradosIds.has(presuVer.id)} className={`px-5 py-2 rounded-xl text-sm font-bold ${cobradosIds.has(presuVer.id)?'bg-slate-100 text-slate-400':'bg-[#1e315f] text-white'}`}>{cobradosIds.has(presuVer.id)?'Ya cobrado':'Cobrar ahora'}</button>
            </div>
          </div>
        </div>
      )}

      <style>{`@media print { .no-print{display:none !important} #print-area{padding:0} body *{visibility:hidden} #print-area, #print-area *{visibility:visible} #print-area{position:absolute;left:0;top:0;width:100%}}`}</style>

      <div className="bg-white p-2 rounded-2xl border flex gap-2 w-fit"><button onClick={()=>setTab('presupuestos')} className={`px-5 py-2.5 rounded-xl text-sm font-bold ${tab==='presupuestos'?'bg-[#1e315f] text-white shadow':'text-slate-500'}`}>📄 Presupuestos</button><button onClick={()=>setTab('caja')} className={`px-5 py-2.5 rounded-xl text-sm font-bold ${tab==='caja'?'bg-[#1e315f] text-white shadow':'text-slate-500'}`}>💰 Caja</button></div>

      {tab==='presupuestos' && (
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-2xl border flex flex-col sm:flex-row justify-between gap-3"><h2 className="font-black text-[#1e315f]">Presupuestos <span className="bg-slate-100 px-2 py-1 rounded-full text-xs ml-2">{presupuestos.length}</span></h2><div className="flex gap-2"><input placeholder="🔍 Buscar..." value={busqPresu} onChange={e=>setBusqPresu(e.target.value)} className="border p-2.5 rounded-xl text-sm flex-1 sm:w-56 bg-slate-50"/><button onClick={()=>setShowPresu(!showPresu)} className="bg-[#1e315f] text-white px-5 py-2.5 rounded-xl text-sm font-bold">{showPresu?'✕ Cerrar':'＋ Nuevo'}</button></div></div>
          {showPresu && (
            <form onSubmit={guardarPresupuesto} className="bg-white p-6 rounded-2xl border space-y-4">
              <div className="grid md:grid-cols-2 gap-3"><div><label className="text-[11px] font-bold">Paciente *</label><select value={form.paciente_id} onChange={e=>setForm({...form,paciente_id:e.target.value})} className="w-full border p-2.5 rounded-xl text-sm mt-1"><option value="">Seleccionar...</option>{pacientes.map(p=><option key={p.id} value={p.id}>{p.apellido} {p.nombres}</option>)}</select></div><div><label className="text-[11px] font-bold">Estado</label><select value={form.estado} onChange={e=>setForm({...form,estado:e.target.value})} className="w-full border p-2.5 rounded-xl text-sm mt-1"><option value="borrador">Borrador</option><option value="enviado">Enviado</option><option value="aprobado">Aprobado</option></select></div></div>
              <div className="grid md:grid-cols-2 gap-3"><div><label className="text-[11px] font-bold">Plan / Diagnóstico general</label><input value={form.plan} onChange={e=>setForm({...form,plan:e.target.value})} placeholder="Ej: Rehabilitación superior con coronas" className="w-full border p-2.5 rounded-xl text-sm mt-1"/></div><div><label className="text-[11px] font-bold">Forma de pago ofrecida</label><input value={form.forma_pago} onChange={e=>setForm({...form,forma_pago:e.target.value})} className="w-full border p-2.5 rounded-xl text-sm mt-1"/></div></div>
              <div className="space-y-2"><div className="flex gap-1.5 flex-wrap">{TRATAMIENTOS_BASE.map(t=><button key={t.desc} type="button" onClick={()=>setItems([...items,{ descripcion:t.desc, cantidad:1, precio_unitario:t.precio }])} className="text-[10px] bg-slate-50 border px-2.5 py-1.5 rounded-full hover:bg-[#1e315f] hover:text-white">+ {t.desc}</button>)}</div>{items.map((it, idx)=>(<div key={idx} className="grid grid-cols-[1fr_70px_110px_40px] gap-2"><input placeholder="Tratamiento" value={it.descripcion} onChange={e=>{ const n=[...items]; n[idx].descripcion=e.target.value; setItems(n)}} className="border p-2 rounded-xl text-sm"/><input type="number" value={it.cantidad} onChange={e=>{ const n=[...items]; n[idx].cantidad=e.target.value; setItems(n)}} className="border p-2 rounded-xl text-sm"/><input type="number" value={it.precio_unitario} onChange={e=>{ const n=[...items]; n[idx].precio_unitario=e.target.value; setItems(n)}} className="border p-2 rounded-xl text-sm"/><button type="button" onClick={()=>setItems(items.filter((_,i)=>i!==idx))} className="bg-red-50 text-red-600 rounded-xl">✕</button></div>))}<button type="button" onClick={()=>setItems([...items,{descripcion:'',cantidad:1,precio_unitario:0}])} className="text-xs bg-slate-100 px-3 py-1.5 rounded-xl font-bold">+ Fila</button></div>
              <div className="grid grid-cols-3 gap-3 bg-slate-50 p-4 rounded-2xl border"><div><div className="text-[10px] font-bold text-slate-400">SUBTOTAL</div><div className="font-black">${subtotal.toLocaleString('es-AR')}</div></div><div><label className="text-[10px] font-bold">DESCUENTO</label><input type="number" value={form.descuento} onChange={e=>setForm({...form,descuento:e.target.value})} className="w-full border p-2 rounded-xl text-sm mt-1"/></div><div><div className="text-[10px] font-bold text-slate-400">TOTAL</div><div className="font-black text-[#1e315f] text-lg">${total.toLocaleString('es-AR')}</div></div></div>
              <div className="grid md:grid-cols-2 gap-3"><div><label className="text-[11px] font-bold">Validez (días)</label><input value={form.validez} onChange={e=>setForm({...form,validez:e.target.value})} className="w-full border p-2.5 rounded-xl text-sm mt-1"/></div><div><label className="text-[11px] font-bold">Observaciones clínicas</label><textarea value={form.observaciones} onChange={e=>setForm({...form,observaciones:e.target.value})} className="w-full border p-2.5 rounded-xl text-sm mt-1" placeholder="Indicaciones, cuidados, etc..."/></div></div>
              <button className="w-full bg-[#1e315f] text-white p-3 rounded-xl font-bold">💾 Guardar Presupuesto</button>
            </form>
          )}
          <div className="grid gap-2">
            {presupuestosFiltrados.map(pr=>{
              const yaCobrado = cobradosIds.has(pr.id)
              return (
                <div key={pr.id} className="bg-white p-4 rounded-2xl border flex flex-col sm:flex-row justify-between gap-3">
                  <div className="flex-1 cursor-pointer" onClick={()=>setPresuVer(pr)}><div className="font-bold text-sm">{pr.numero} - {pr.pacientes?.apellido} {pr.pacientes?.nombres} <span className={`ml-2 text-[10px] px-2 py-0.5 rounded-full text-white ${pr.estado==='aprobado'?'bg-emerald-600':pr.estado==='enviado'?'bg-blue-600':'bg-slate-400'}`}>{pr.estado} {yaCobrado && '• COBRADO'}</span></div><div className="text-xs text-slate-500">{new Date(pr.created_at).toLocaleDateString('es-AR')} • ${Number(pr.total).toLocaleString('es-AR')} • {pr.items?.length} items - Click para ver plan</div></div>
                  <div className="flex gap-1 flex-wrap">
                    <button onClick={()=>setPresuVer(pr)} className="text-[11px] bg-slate-900 text-white px-3 py-1.5 rounded-xl font-bold">👁️ Ver Plan</button>
                    <button onClick={()=>enviarWhatsApp(pr)} className="text-[11px] bg-[#25D366] text-white px-3 py-1.5 rounded-xl font-bold">WhatsApp</button>
                    <button disabled={yaCobrado} onClick={()=>setModalCobro({ presu: pr, metodo:'efectivo' })} className={`text-[11px] px-3 py-1.5 rounded-xl font-bold ${yaCobrado?'bg-slate-100 text-slate-400':'bg-emerald-600 text-white'}`}>{yaCobrado?'✓ Cobrado':'Cobrar'}</button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {tab==='caja' && (
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-2xl border"><div className="flex justify-between"><h2 className="font-black text-[#1e315f]">Caja Diaria</h2><input type="date" value={filtroFecha} onChange={e=>setFiltroFecha(e.target.value)} className="border p-2 rounded-xl text-sm"/></div><div className="grid grid-cols-3 gap-3 mt-4"><div className="bg-emerald-50 border p-4 rounded-2xl"><div className="text-[10px] font-bold text-emerald-700">INGRESOS</div><div className="font-black text-emerald-700 text-xl">${ingresosDia.toLocaleString('es-AR')}</div></div><div className="bg-red-50 border p-4 rounded-2xl"><div className="text-[10px] font-bold text-red-700">EGRESOS</div><div className="font-black text-red-700 text-xl">${egresosDia.toLocaleString('es-AR')}</div></div><div className="bg-[#1e315f] p-4 rounded-2xl text-white"><div className="text-[10px] opacity-70">BALANCE</div><div className="font-black text-xl">${(ingresosDia-egresosDia).toLocaleString('es-AR')}</div></div></div></div>
          <form onSubmit={guardarMovimiento} className="bg-white p-5 rounded-2xl border grid md:grid-cols-5 gap-2"><select value={formCaja.tipo} onChange={e=>setFormCaja({...formCaja,tipo:e.target.value})} className="border p-2.5 rounded-xl text-sm"><option value="ingreso">Ingreso</option><option value="egreso">Egreso</option></select><input placeholder="Concepto" value={formCaja.concepto} onChange={e=>setFormCaja({...formCaja,concepto:e.target.value})} required className="border p-2.5 rounded-xl text-sm md:col-span-2"/><input type="number" placeholder="Monto" value={formCaja.monto} onChange={e=>setFormCaja({...formCaja,monto:e.target.value})} required className="border p-2.5 rounded-xl text-sm"/><button className="bg-[#1e315f] text-white rounded-xl font-bold text-sm">＋</button></form>
          <div className="bg-white rounded-2xl border overflow-hidden">{balanceDia.map(m=>(<div key={m.id} className="p-3 border-b flex justify-between text-sm"><div><span className={m.tipo==='ingreso'?'text-emerald-600 font-bold':'text-red-600 font-bold'}>{m.tipo==='ingreso'?'+':'-'} ${Number(m.monto).toLocaleString('es-AR')}</span> • {m.concepto}</div><div className="text-[11px] text-slate-400">{m.metodo_pago}</div></div>))}{balanceDia.length===0 && <div className="p-8 text-center text-sm text-slate-400">Sin movimientos</div>}</div>
        </div>
      )}
    </div>
  )
}