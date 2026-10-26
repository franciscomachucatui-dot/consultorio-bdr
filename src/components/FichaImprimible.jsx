import React from 'react'

export default function FichaImprimible({ paciente, odontograma={}, antecedentes={}, observaciones='', prestaciones=[] }) {
  if(!paciente) return null

  const parse = (d) => {
    if(!d) return null
    if(typeof d === 'string'){
      const s = d.toLowerCase()
      const azul = s.includes('azul') || s==='requerido'
      return { color: azul? '#60a5fa' : '#f87171', icon: s==='existente'||s==='requerido'? '●' : d }
    }
    if(typeof d === 'object'){
      const c = String(d.color||'').toLowerCase()
      const color = c==='azul'? '#60a5fa' : c==='rojo'? '#f87171' : d.color || '#f87171'
      const icon = d.icono || d.icon || d.simbolo || ''
      return { color, icon }
    }
    return null
  }

  const DienteTrapecio = ({ num }) => {
    const data = odontograma[num] || odontograma[String(num)] || null
    const total = data?.total? parse(data.total) : null
    const get = (k) => {
      if(total) return total
      if(!data) return null
      const key = Object.keys(data).find(x=>x.toLowerCase()===k.toLowerCase())
      return key? parse(data[key]) : null
    }
    const top = get('vestibular')
    const bottom = get('palatina') || get('palatino') || get('lingual')
    const left = get('mesial')
    const right = get('distal')
    const center = get('oclusal') || get('incisal') || get('centro')
    const fillCenter = center?.color || total?.color || 'white'
    const iconCenter = total?.icon || center?.icon || ''
    return (
      <div style={{ textAlign:'center' }}>
        <svg width="34" height="34" viewBox="0 0 36 36" style={{ display:'block' }}>
          <polygon points="0,0 36,0 27,9 9,9" fill={top?.color || 'white'} stroke="black" strokeWidth="0.8"/>
          <polygon points="0,36 36,36 27,27 9,27" fill={bottom?.color || 'white'} stroke="black" strokeWidth="0.8"/>
          <polygon points="0,0 9,9 9,27 0,36" fill={left?.color || 'white'} stroke="black" strokeWidth="0.8"/>
          <polygon points="36,0 27,9 27,27 36,36" fill={right?.color || 'white'} stroke="black" strokeWidth="0.8"/>
          <polygon points="9,9 27,9 27,27 9,27" fill={fillCenter} stroke="black" strokeWidth="0.8"/>
          {iconCenter && <text x="18" y="20" textAnchor="middle" fontSize="7" fontWeight="bold">{iconCenter}</text>}
        </svg>
        <div style={{ fontSize:'7px', fontWeight:'bold' }}>{num}</div>
      </div>
    )
  }

  const Check = ({ val }) => {
    const v = String(val||'').toUpperCase()
    return (
      <span style={{ display:'inline-flex', border:'1px solid black', fontSize:'8px' }}>
        <span style={{ borderRight:'1px solid black', padding:'0 2px', background: v==='SI'?'black':'white', color: v==='SI'?'white':'black', fontWeight:'bold' }}>SI</span>
        <span style={{ padding:'0 2px', background: v==='NO'?'black':'white', color: v==='NO'?'white':'black', fontWeight:'bold' }}>NO</span>
      </span>
    )
  }

  return (
    <div id="print-area" style={{ width:'100%', maxWidth:'200mm', padding:'4mm', fontFamily:'Arial', background:'white', color:'black', boxSizing:'border-box' }}>
      <div style={{ textAlign:'center', borderBottom:'2px solid black', paddingBottom:'3px' }}>
        <div style={{ fontWeight:'bold', fontSize:'13px' }}>FICHA ODONTOLOGICA</div>
        <div style={{ fontSize:'10px', fontWeight:'bold', textTransform:'uppercase' }}>{paciente.obra_social || 'PARTICULAR'}</div>
      </div>
      <div style={{ fontSize:'9px', marginTop:'4px', lineHeight:'15px' }}>
        <div>Obra Social: <b>{paciente.obra_social}</b> | Afiliado N°: <b>{paciente.afiliado_numero || '-'}</b> | Plan: <b>{paciente.obra_social_plan || '-'}</b> | DNI: <b>{paciente.dni}</b> | Nac: <b>{paciente.fecha_nacimiento? String(paciente.fecha_nacimiento).split('-').reverse().join('/') : '-'}</b></div>
        <div>Apellido: <b>{paciente.apellido}</b> | Nombres: <b>{paciente.nombres}</b> | Dom: <b>{paciente.direccion} - {paciente.localidad}</b> | Tel: <b>{paciente.telefono}</b></div>
      </div>
      <div style={{ marginTop:'6px', border:'1px solid black', padding:'4px' }}>
        <div style={{ fontSize:'8px', fontWeight:'bold', marginBottom:'4px' }}><span style={{ background:'#f87171', padding:'0 5px', border:'1px solid black' }}></span> ROJO=Existente &nbsp; <span style={{ background:'#60a5fa', padding:'0 5px', border:'1px solid black' }}></span> AZUL=Requerido</div>
        <div style={{ display:'flex', justifyContent:'space-between', width:'100%' }}><div style={{ display:'flex', gap:'1px' }}>{[18,17,16,15,14,13,12,11].map(n=><DienteTrapecio key={n} num={n}/>)}</div><div style={{ width:'1px', background:'black', margin:'0 3px' }}></div><div style={{ display:'flex', gap:'1px' }}>{[21,22,23,24,25,26,27,28].map(n=><DienteTrapecio key={n} num={n}/>)}</div></div>
        <div style={{ display:'flex', justifyContent:'space-between', marginTop:'4px', width:'100%' }}><div style={{ display:'flex', gap:'1px' }}>{[48,47,46,45,44,43,42,41].map(n=><DienteTrapecio key={n} num={n}/>)}</div><div style={{ width:'1px', background:'black', margin:'0 3px' }}></div><div style={{ display:'flex', gap:'1px' }}>{[31,32,33,34,35,36,37,38].map(n=><DienteTrapecio key={n} num={n}/>)}</div></div>
        <div style={{ borderTop:'1px dashed black', marginTop:'6px', paddingTop:'4px', display:'flex', justifyContent:'center', gap:'20px' }}>
          <div><div style={{ fontSize:'7px', fontWeight:'bold' }}>DERECHA</div><div style={{ display:'flex', gap:'1px' }}>{[55,54,53,52,51].map(n=><DienteTrapecio key={n} num={n}/>)}</div><div style={{ display:'flex', gap:'1px', marginTop:'2px' }}>{[85,84,83,82,81].map(n=><DienteTrapecio key={n} num={n}/>)}</div></div>
          <div style={{ borderLeft:'1px solid black', paddingLeft:'20px' }}><div style={{ fontSize:'7px', fontWeight:'bold' }}>IZQUIERDA</div><div style={{ display:'flex', gap:'1px' }}>{[61,62,63,64,65].map(n=><DienteTrapecio key={n} num={n}/>)}</div><div style={{ display:'flex', gap:'1px', marginTop:'2px' }}>{[71,72,73,74,75].map(n=><DienteTrapecio key={n} num={n}/>)}</div></div>
        </div>
      </div>
      <div style={{ marginTop:'6px', border:'1px solid black', padding:'4px' }}>
        <div style={{ fontWeight:'bold', fontSize:'9px' }}>ANTECEDENTES MÉDICOS al {new Date().toLocaleDateString('es-AR')}</div>
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'2px 20px', fontSize:'9px', marginTop:'3px' }}>
          {['Problemas cardiacos','Diabetes','Hepatitis','Consume drogas?','Presión anormal','Alergias','Asma','Anemia','Epilepsia','Embarazo','Medicación actual','Anticoagulantes?','Fuma?'].map(l=>(
            <div key={l} style={{ display:'flex', justifyContent:'space-between', borderBottom:'1px dotted #ccc', padding:'1px 0' }}><span>{l}</span><Check val={antecedentes[l]} /></div>
          ))}
        </div>
        <div style={{ marginTop:'4px', fontSize:'9px' }}><b>Observaciones:</b> <span style={{ borderBottom:'1px solid black', display:'block', minHeight:'14px' }}>{observaciones || ''}</span></div>
      </div>
      <div style={{ marginTop:'6px', border:'1px solid black' }}>
        <div style={{ fontWeight:'bold', fontSize:'9px', background:'#eee', padding:'2px 4px', borderBottom:'1px solid black' }}>PRESTACIONES / TRATAMIENTOS</div>
        <table style={{ width:'100%', borderCollapse:'collapse', fontSize:'8px' }}>
          <thead><tr style={{ background:'#f3f3f3' }}><th style={{ border:'1px solid black', padding:'2px', width:'15%' }}>Fecha</th><th style={{ border:'1px solid black', padding:'2px', width:'10%' }}>Pieza</th><th style={{ border:'1px solid black', padding:'2px', width:'12%' }}>Código</th><th style={{ border:'1px solid black', padding:'2px', width:'15%' }}>Caras</th><th style={{ border:'1px solid black', padding:'2px' }}>Prestación / Descripción</th><th style={{ border:'1px solid black', padding:'2px', width:'12%' }}>Firma</th></tr></thead>
          <tbody>{[...Array(8)].map((_,i)=>{ const p=prestaciones[i]; return <tr key={i} style={{ height:'18px' }}><td style={{ border:'1px solid black', padding:'2px' }}>{p?.fecha || ''}</td><td style={{ border:'1px solid black', padding:'2px', textAlign:'center' }}>{p?.pieza || ''}</td><td style={{ border:'1px solid black', padding:'2px', textAlign:'center' }}>{p?.codigo || ''}</td><td style={{ border:'1px solid black', padding:'2px', textAlign:'center' }}>{p?.caras || ''}</td><td style={{ border:'1px solid black', padding:'2px' }}>{p?.descripcion || ''}</td><td style={{ border:'1px solid black', padding:'2px' }}></td></tr>})}</tbody>
        </table>
      </div>
      <div style={{ display:'flex', justifyContent:'space-between', marginTop:'10px', fontSize:'9px' }}>
        <div style={{ borderTop:'1px solid black', width:'180px', textAlign:'center', paddingTop:'2px' }}>Firma y sello Profesional</div>
        <div style={{ borderTop:'1px solid black', width:'100px', textAlign:'center', paddingTop:'2px' }}>Matrícula N°</div>
        <div style={{ borderTop:'1px solid black', width:'180px', textAlign:'center', paddingTop:'2px' }}>Firma Paciente</div>
      </div>
    </div>
  )
}