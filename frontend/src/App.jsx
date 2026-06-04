import React, { useState, useEffect } from 'react';

function App() {
  const [loading, setLoading] = useState(false);
  const [metadata, setMetadata] = useState({
    services: ['Cardiologie', 'Chirurgie Générale', 'Maternité', 'Neurologie', 'Oncologie', 'Orthopédie', 'Psychiatrie', 'Pédiatrie', 'Réanimation', 'Urgences'],
    jours_semaine: ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'],
    saisons: ['Hiver', 'Printemps', 'Eté', 'Automne']
  });

  // Form State
  const [formData, setFormData] = useState({
    service: 'Neurologie',
    temperature: 10,
    est_ferie: false,
    en_greve: false,
    date: ''
  });

  // Result State
  const [result, setResult] = useState(null);

  // Active Navigation Tab
  const [activeTab, setActiveTab] = useState('Dashboard');

  // Load choices on mount
  useEffect(() => {
    fetch('http://localhost:8000/api/metadata/')
      .then(res => {
        if (!res.ok) throw new Error("Metadata API returned error");
        return res.json();
      })
      .then(data => {
        if (data.services && data.services.length > 0) {
          setMetadata({
            services: data.services,
            jours_semaine: data.jours_semaine,
            saisons: data.saisons
          });
        }
      })
      .catch(err => {
        console.warn("Could not load backend metadata, using defaults:", err);
      });
  }, []);

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };
  // Derived values from selected date
  const getFrenchDay = (dateStr) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    const days = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
    return days[d.getUTCDay()];
  };
  const getFrenchSeason = (dateStr) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    const month = d.getUTCMonth() + 1;
    if (month === 12 || month === 1 || month === 2) return 'Hiver';
    if (month >= 3 && month <= 5) return 'Printemps';
    if (month >= 6 && month <= 8) return 'Eté';
    return 'Automne';
  };
  const derivedJour = getFrenchDay(formData.date);
  const derivedSaison = getFrenchSeason(formData.date);

  const runPrediction = (e) => {
    e.preventDefault();
    if (!formData.date) {
      alert('Veuillez sélectionner une date avant de lancer la prédiction.');
      return;
    }
    setLoading(true);

    fetch('http://localhost:8000/api/predict/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ...formData, jour_semaine: derivedJour, saison: derivedSaison }),
    })
      .then(res => {
        if (!res.ok) throw new Error("Prediction API error");
        return res.json();
      })
      .then(data => {
        if (data.success) {
          setResult(data);
        } else {
          alert("Error: " + data.error);
        }
      })
      .catch(err => {
        console.error("Prediction failed:", err);
        alert("Failed to reach Django backend. Please ensure server is running at http://localhost:8000");
      })
      .finally(() => {
        setLoading(false);
      });
  };

  const downloadReport = () => {
    if (!result) return;
    const now = new Date();
    const dateLabel = formData.date || now.toISOString().split('T')[0];

    const totalEquip = result.forecast.equipements;
    const lits = Math.max(1, Math.floor(totalEquip * 0.5));
    const moniteurs = Math.max(1, Math.floor(totalEquip * 0.3));
    const respirateurs = Math.max(0, totalEquip - lits - moniteurs);

    const html = `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <title>Rapport de Prédiction – ${dateLabel}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Segoe UI', sans-serif; color: #1f2937; background: #f9fafb; padding: 40px; }
    h1 { font-size: 26px; color: #1e3a5f; margin-bottom: 4px; }
    .subtitle { font-size: 13px; color: #6b7280; margin-bottom: 32px; }
    .section { background: #fff; border-radius: 12px; padding: 24px; margin-bottom: 20px; border: 1px solid #e5e7eb; }
    .section h2 { font-size: 15px; font-weight: 700; color: #374151; margin-bottom: 16px; border-bottom: 1px solid #f3f4f6; padding-bottom: 8px; }
    .badge { display: inline-block; padding: 4px 14px; border-radius: 99px; font-size: 13px; font-weight: 700; }
    .badge.danger { background: #fef2f2; color: #b91c1c; }
    .badge.success { background: #f0fdf4; color: #15803d; }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin-top: 12px; }
    .kpi { background: #f9fafb; border-radius: 8px; padding: 16px; text-align: center; border: 1px solid #e5e7eb; }
    .kpi .val { font-size: 32px; font-weight: 800; color: #1e3a5f; }
    .kpi .lbl { font-size: 12px; color: #6b7280; margin-top: 4px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    td { padding: 8px 12px; border-bottom: 1px solid #f3f4f6; }
    td:first-child { color: #6b7280; width: 40%; }
    td:last-child { font-weight: 600; }
    ul { list-style: none; padding: 0; }
    ul li { padding: 10px 14px; border-left: 4px solid ${result.prediction.risk_code === 1 ? '#ef4444' : '#22c55e'}; background: #f9fafb; border-radius: 4px; margin-bottom: 8px; font-size: 13px; }
    .footer { text-align: center; font-size: 11px; color: #9ca3af; margin-top: 32px; }
    @media print { body { background: #fff; padding: 20px; } }
  </style>
</head>
<body>
  <h1>🏥 Rapport de Prédiction Hospitalière</h1>
  <p class="subtitle">Généré le ${now.toLocaleDateString('fr-FR', { weekday:'long', year:'numeric', month:'long', day:'numeric' })} à ${now.toLocaleTimeString('fr-FR')} — Modèle de Prédiction</p>
 
  <div class="section">
    <h2>Paramètres de la Prédiction</h2>
    <table>
      <tr><td>Date</td><td>${dateLabel}</td></tr>
      <tr><td>Jour de la semaine</td><td>${derivedJour || '—'}</td></tr>
      <tr><td>Saison</td><td>${derivedSaison || '—'}</td></tr>
      <tr><td>Service hospitalier</td><td>${formData.service}</td></tr>
      <tr><td>Température</td><td>${formData.temperature} °C</td></tr>
      <tr><td>Jour férié</td><td>${formData.est_ferie ? 'Oui' : 'Non'}</td></tr>
      <tr><td>En grève</td><td>${formData.en_greve ? 'Oui' : 'Non'}</td></tr>
    </table>
  </div>
 
  <div class="section">
    <h2>Résultat de la Prédiction</h2>
    <p>Risque de réadmission : <span class="badge ${result.prediction.risk_code === 1 ? 'danger' : 'success'}">${result.prediction.risk}</span></p>
    <p style="margin-top:12px; font-size:14px;">Probabilité calculée : <strong>${(result.prediction.probability * 100).toFixed(1)}%</strong></p>
  </div>
 
  <div class="section">
    <h2>Ressources Humaines Estimées</h2>
    <div class="grid">
      <div class="kpi"><div class="val">${result.forecast.medecins}</div><div class="lbl">Médecins</div></div>
      <div class="kpi"><div class="val">${result.forecast.infirmiers}</div><div class="lbl">Infirmiers</div></div>
      <div class="kpi"><div class="val">${result.forecast.equipements}</div><div class="lbl">Équipements</div></div>
    </div>
    
    <div style="margin-top: 20px; padding: 16px; background: #fff5f5; border-radius: 8px; border: 1px solid #fee2e2;">
      <h3 style="font-size: 13px; font-weight: 700; color: #b91c1c; margin-bottom: 8px;">Détail des Équipements Requis (${totalEquip}) :</h3>
      <div style="display: flex; gap: 24px; font-size: 13px; color: #374151;">
        <div>🛌 Lits / Brancards : <strong>${lits}</strong></div>
        <div>🖥️ Moniteurs : <strong>${moniteurs}</strong></div>
        <div>🫁 Respirateurs : <strong>${respirateurs}</strong></div>
      </div>
    </div>

    <p style="margin-top:14px; font-size:13px; color:#6b7280;">Patients attendus estimés : <strong style="color:#1f2937">${result.forecast.patients}</strong></p>
  </div>
 
  <div class="section">
    <h2>Actions Recommandées</h2>
    <ul>${result.recommendations.map(r => `<li>${r}</li>`).join('')}</ul>
  </div>
 
  <p class="footer">Hôpital Intelligent — Admin Portal • Rapport confidentiel à usage interne</p>
  <script>window.onload = () => window.print();<\/script>
</body>
</html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const win = window.open(url, '_blank');
    if (win) win.focus();
  };

  // Icon Components
  const ActivityIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2" /></svg>
  );

  const PredictionsIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17" /><polyline points="16 7 22 7 22 13" /></svg>
  );

  const UsersIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>
  );

  const AlertIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></svg>
  );

  const HomeIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><polyline points="9 22 9 12 15 12 15 22" /></svg>
  );

  return (
    <div className="dashboard-container">
      {/* Sidebar navigation matching mock design */}
      <aside className="sidebar">
        <div className="sidebar-logo">
          <div className="logo-icon">HI</div>
          <div className="logo-text">
            <h1>Hôpital Intelligent</h1>
            <span>Admin Portal</span>
          </div>
        </div>

        <div className="sidebar-user">
          <div className="user-avatar">A</div>
          <div className="user-info">
            <div className="user-email" title="admin@hopital.ma">admin@hopital.ma</div>
            <div className="user-role">Admin Portal</div>
          </div>
        </div>

        <nav className="nav-section">
          <div className="nav-label">Navigation</div>
          <a href="#" onClick={() => setActiveTab('Dashboard')} className={`nav-item ${activeTab === 'Dashboard' ? 'active' : ''}`}>
            <HomeIcon />
            <span>Dashboard</span>
          </a>
          <a href="#" onClick={() => setActiveTab('Personnel')} className={`nav-item ${activeTab === 'Personnel' ? 'active' : ''}`}>
            <UsersIcon />
            <span>Personnel</span>
          </a>
          <a href="#" onClick={() => setActiveTab('Patients')} className={`nav-item ${activeTab === 'Patients' ? 'active' : ''}`}>
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>
            <span>Patients</span>
          </a>
          <a href="#" onClick={() => setActiveTab('Alertes')} className={`nav-item ${activeTab === 'Alertes' ? 'active' : ''}`}>
            <AlertIcon />
            <span>Alertes</span>
          </a>
          <a href="#" onClick={() => setActiveTab('Audit Logs')} className={`nav-item ${activeTab === 'Audit Logs' ? 'active' : ''}`}>
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /><polyline points="10 9 9 9 8 9" /></svg>
            <span>Audit Logs</span>
          </a>
          <a href="#" onClick={() => setActiveTab('Prédictions')} className={`nav-item ${activeTab === 'Prédictions' ? 'active' : ''}`}>
            <PredictionsIcon />
            <span>Prédictions</span>
          </a>
          <a href="#" onClick={() => setActiveTab('Vue 3D')} className={`nav-item ${activeTab === 'Vue 3D' ? 'active' : ''}`}>
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" /><polyline points="3.27 6.96 12 12.01 20.73 6.96" /><line x1="12" y1="22.08" x2="12" y2="12" /></svg>
            <span>Vue 3D</span>
          </a>
        </nav>

        <div className="sidebar-footer">
          <a href="#" className="nav-item">
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></svg>
            <span>Déconnexion</span>
          </a>
        </div>
      </aside>

      {/* Main dashboard view */}
      <main className="main-content">
        <header className="top-header">
          <div className="breadcrumbs">
            <span>Hôpital Intelligent</span> &gt; <span className="current">{activeTab}</span>
          </div>
          <div className="header-actions">
            <div className="notification-bell">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg>
              <span className="bell-badge"></span>
            </div>
            <div className="profile-badge">
              <span>Admin</span>
              <span className="badge-role">admin@hopital.ma</span>
            </div>
          </div>
        </header>

        {activeTab === 'Dashboard' && (
          <div className="dashboard-viewport">
            <div className="welcome-banner">
              <h2>Hospital Administration 🏥</h2>
              <p>Aperçu global des opérations et de l'occupation du CHU Paris-Centre</p>
            </div>
            
            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-icon purple"><UsersIcon /></div>
                <div className="stat-info">
                  <span className="stat-value">142</span>
                  <span className="stat-label">Patients Hospitalisés</span>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon blue"><ActivityIcon /></div>
                <div className="stat-info">
                  <span className="stat-value">84%</span>
                  <span className="stat-label">Taux d'Occupation</span>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon orange"><HomeIcon /></div>
                <div className="stat-info">
                  <span className="stat-value">18</span>
                  <span className="stat-label">Lits Disponibles</span>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon yellow">
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></svg>
                </div>
                <div className="stat-info">
                  <span className="stat-value">3</span>
                  <span className="stat-label">Alertes Actives</span>
                </div>
              </div>
            </div>

            <div className="dashboard-card" style={{ marginTop: '12px' }}>
              <div className="card-title">Taux d'occupation par Service</div>
              <div className="status-list">
                <div className="status-item">
                  <span className="status-indicator">Urgences</span>
                  <span className="status-bar-outer"><span className="status-bar-inner red" style={{ width: '95%' }}></span></span>
                  <span className="status-count">95%</span>
                </div>
                <div className="status-item">
                  <span className="status-indicator">Cardiologie</span>
                  <span className="status-bar-outer"><span className="status-bar-inner yellow" style={{ width: '85%' }}></span></span>
                  <span className="status-count">85%</span>
                </div>
                <div className="status-item">
                  <span className="status-indicator">Réanimation</span>
                  <span className="status-bar-outer"><span className="status-bar-inner red" style={{ width: '90%' }}></span></span>
                  <span className="status-count">90%</span>
                </div>
                <div className="status-item">
                  <span className="status-indicator">Neurologie</span>
                  <span className="status-bar-outer"><span className="status-bar-inner green" style={{ width: '70%' }}></span></span>
                  <span className="status-count">70%</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'Prédictions' && (
          <div className="dashboard-viewport">
            <div className="welcome-banner">
              <h2>Prédictions</h2>
              <p>Modèle d'analyse prédictive des réadmissions et des besoins en ressources cliniques</p>
            </div>

            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-icon purple">
                  <UsersIcon />
                </div>
                <div className="stat-info">
                  <span className="stat-value">
                    {result ? `${(result.prediction.probability * 100).toFixed(0)}%` : '--'}
                  </span>
                  <span className="stat-label">Probabilité de Réadmission</span>
                </div>
              </div>

              <div className="stat-card">
                <div className="stat-icon blue">
                  <ActivityIcon />
                </div>
                <div className="stat-info">
                  <span className="stat-value">
                    {result ? result.forecast.patients : '--'}
                  </span>
                  <span className="stat-label">Admissions Prévues</span>
                </div>
              </div>

              <div className="stat-card">
                <div className="stat-icon orange">
                  <HomeIcon />
                </div>
                <div className="stat-info">
                  <span className="stat-value">
                    {result ? result.forecast.chambres : '--'}
                  </span>
                  <span className="stat-label">Besoins Chambres</span>
                </div>
              </div>

              <div className="stat-card">
                <div className="stat-icon yellow">
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>
                </div>
                <div className="stat-info">
                  <span className="stat-value">
                    {result ? result.recommendations.length : '0'}
                  </span>
                  <span className="stat-label">Recommandations Actives</span>
                </div>
              </div>
            </div>

            <div className="main-split-grid">
              <div className="dashboard-card">
                <div className="card-title">
                  Paramètres de Prédiction
                </div>

                <form onSubmit={runPrediction} className="prediction-form">
                  <div className="form-group">
                    <label>Service Hospitalier</label>
                    <select
                      className="form-control"
                      name="service"
                      value={formData.service}
                      onChange={handleInputChange}
                    >
                      {metadata.services.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>

                  <div className="form-group">
                    <label>Température (°C)</label>
                    <input
                      type="number"
                      className="form-control"
                      name="temperature"
                      value={formData.temperature}
                      onChange={handleInputChange}
                    />
                  </div>

                  <div className="form-group">
                    <label>
                      Date <span style={{ color: '#f87171', fontWeight: 700 }}>*</span>
                    </label>
                    <input
                      type="date"
                      className="form-control"
                      name="date"
                      value={formData.date}
                      onChange={handleInputChange}
                      required
                      style={{ borderColor: !formData.date ? '#f87171' : undefined }}
                    />
                    {!formData.date && (
                      <span style={{ fontSize: '11px', color: '#f87171', marginTop: '4px', display: 'block' }}>
                        La date est obligatoire — le jour et la saison en sont dérivés automatiquement.
                      </span>
                    )}
                    {formData.date && (
                      <span style={{ fontSize: '11px', color: '#6b7280', marginTop: '4px', display: 'block' }}>
                        📅 {derivedJour} · {derivedSaison}
                      </span>
                    )}
                  </div>

                  <div className="form-switch-row">
                    <label>Jour Férié</label>
                    <label className="switch">
                      <input
                        type="checkbox"
                        name="est_ferie"
                        checked={formData.est_ferie}
                        onChange={handleInputChange}
                      />
                      <span className="slider"></span>
                    </label>
                  </div>

                  <div className="form-switch-row">
                    <label>En Grève</label>
                    <label className="switch">
                      <input
                        type="checkbox"
                        name="en_greve"
                        checked={formData.en_greve}
                        onChange={handleInputChange}
                      />
                      <span className="slider"></span>
                    </label>
                  </div>

                  <button type="submit" className="btn-primary" disabled={loading || !formData.date}>
                    {loading ? <div className="spinner"></div> : "Lancer la prédiction"}
                  </button>
                </form>
              </div>

              <div className="dashboard-card">
                <div className="card-title" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span>Résultats &amp; Estimations</span>
                  {result && (
                    <button
                      onClick={downloadReport}
                      style={{
                        display: 'flex', alignItems: 'center', gap: '6px',
                        background: 'linear-gradient(135deg,#6366f1,#8b5cf6)',
                        color: '#fff', border: 'none', borderRadius: '8px',
                        padding: '7px 14px', fontSize: '12px', fontWeight: 600,
                        cursor: 'pointer', whiteSpace: 'nowrap'
                      }}
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                      Télécharger le rapport
                    </button>
                  )}
                </div>

                {result ? (
                  <div className="results-container">
                    <div className="status-list">
                      <div className="card-title" style={{ fontSize: '14px', marginBottom: '8px', border: 'none', padding: 0 }}>
                        Besoins Ressources Estimées
                      </div>
                      <div className="status-item">
                        <span className="status-indicator" style={{ display: 'flex', alignItems: 'center' }}>
                          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '8px', color: '#22c55e' }}><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/><path d="M19 8h2"/><path d="M20 7v2"/></svg>
                          Médecins requis
                        </span>
                        <span className="status-bar-outer"><span className="status-bar-inner green" style={{ width: `${Math.min(100, result.forecast.medecins * 6)}%` }}></span></span>
                        <span className="status-count">{result.forecast.medecins}</span>
                      </div>
                      <div className="status-item">
                        <span className="status-indicator" style={{ display: 'flex', alignItems: 'center' }}>
                          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '8px', color: '#eab308' }}><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>
                          Infirmiers requis
                        </span>
                        <span className="status-bar-outer"><span className="status-bar-inner yellow" style={{ width: `${Math.min(100, result.forecast.infirmiers * 2.5)}%` }}></span></span>
                        <span className="status-count">{result.forecast.infirmiers}</span>
                      </div>
                      <div className="status-item" style={{ marginBottom: '2px' }}>
                        <span className="status-indicator" style={{ display: 'flex', alignItems: 'center' }}>
                          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '8px', color: '#ef4444' }}><rect x="2" y="2" width="20" height="8" rx="2" ry="2" /><rect x="2" y="14" width="20" height="8" rx="2" ry="2" /><line x1="6" y1="6" x2="6.01" y2="6" /><line x1="6" y1="18" x2="6.01" y2="18" /></svg>
                          Équipements requis
                        </span>
                        <span className="status-bar-outer"><span className="status-bar-inner red" style={{ width: `${Math.min(100, result.forecast.equipements * 2.5)}%` }}></span></span>
                        <span className="status-count">{result.forecast.equipements}</span>
                      </div>
                      {(() => {
                        const totalEquip = result.forecast.equipements;
                        const lits = Math.max(1, Math.floor(totalEquip * 0.5));
                        const moniteurs = Math.max(1, Math.floor(totalEquip * 0.3));
                        const respirateurs = Math.max(0, totalEquip - lits - moniteurs);
                        return (
                          <div className="equipment-details" style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(3, 1fr)',
                            gap: '8px',
                            paddingLeft: '24px',
                            fontSize: '11px',
                            color: 'var(--text-muted)',
                            marginTop: '-4px',
                            marginBottom: '8px'
                          }}>
                            <div style={{ backgroundColor: '#fff5f5', padding: '6px', borderRadius: '6px', border: '1px solid #fee2e2', textAlign: 'center' }}>
                              <strong style={{ display: 'block', fontSize: '13px', color: '#e53e3e' }}>{lits}</strong>
                              Lits / Brancards
                            </div>
                            <div style={{ backgroundColor: '#fff5f5', padding: '6px', borderRadius: '6px', border: '1px solid #fee2e2', textAlign: 'center' }}>
                              <strong style={{ display: 'block', fontSize: '13px', color: '#e53e3e' }}>{moniteurs}</strong>
                              Moniteurs
                            </div>
                            <div style={{ backgroundColor: '#fff5f5', padding: '6px', borderRadius: '6px', border: '1px solid #fee2e2', textAlign: 'center' }}>
                              <strong style={{ display: 'block', fontSize: '13px', color: '#e53e3e' }}>{respirateurs}</strong>
                              Respirateurs
                            </div>
                          </div>
                        );
                      })()}
                    </div>

                    <div className="result-card-inner">
                      <div className="result-meta">
                        <span className="label">Risque de Réadmission</span>
                        <span className="value">{result.prediction.risk}</span>
                      </div>
                      <span className={`result-status-badge ${result.prediction.risk_code === 1 ? 'danger' : 'success'}`}>
                        {result.prediction.risk_code === 1 ? 'Attention' : 'Sécurisé'}
                      </span>
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', fontWeight: 'bold' }}>
                        <span>Niveau de Risque calculé</span>
                        <span>{(result.prediction.probability * 100).toFixed(1)}%</span>
                      </div>
                      <div className="gauge-outer">
                        <div
                          className={`gauge-inner ${result.prediction.risk_code === 1 ? 'danger' : 'success'}`}
                          style={{ width: `${result.prediction.probability * 100}%` }}
                        ></div>
                      </div>
                    </div>

                    {result.recommendations && result.recommendations.length > 0 && (
                      <div className="recommendations-box">
                        <h4>Actions Recommandées</h4>
                        <ul className="recommendations-list">
                          {result.recommendations.map((rec, i) => <li key={i}>{rec}</li>)}
                        </ul>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="empty-state">
                    <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" /><polyline points="14 2 14 8 20 8" /><path d="M12 18v-6" /><path d="M9 15h6" /></svg>
                    <p>Aucune prédiction lancée.<br />Remplissez le formulaire de gauche et cliquez sur "Lancer la prédiction".</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab !== 'Dashboard' && activeTab !== 'Prédictions' && (
          <div className="dashboard-viewport">
            <div className="dashboard-card" style={{ padding: '60px 24px', textAlign: 'center' }}>
              <div style={{ fontSize: '48px', marginBottom: '16px' }}>📊</div>
              <h3>Module {activeTab}</h3>
              <p style={{ color: 'var(--text-muted)', marginTop: '8px', fontSize: '14px' }}>
                Ce module est en cours d'intégration dans le portail administratif Hôpital Intelligent.
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
