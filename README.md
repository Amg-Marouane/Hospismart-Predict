# 🏥 Hôpital Intelligent – Admin Portal

Ce projet est une application web intelligente conçue pour aider l'équipe administrative du **CHU Paris-Centre** à prévoir le flux de patients, à évaluer les risques de réadmission et à optimiser l'allocation des ressources médicales (Médecins, Infirmiers, Équipements).

---

## 📁 Structure du Projet

Voici l'organisation de l'arborescence du projet :

```text
test/
├── CHU_Paris_Centre_dataset.csv    # Jeu de données d'entraînement (historique hospitalier)
├── train_model.py                  # Script Python d'entraînement du modèle XGBoost Classifier
├── model_prediction.ipynb          # Notebook de recherche et d'expérimentation du modèle
├── best_xgb_classifier.joblib      # Modèle XGBoost entraîné et sérialisé
├── scaler.joblib                   # Scaler StandardScaler pour les caractéristiques numériques
├── label_encoders.joblib           # Encoders pour les colonnes catégorielles
├── group_medians.joblib            # Valeurs médianes par (Service, Saison) pour les données manquantes
│
├── backend/                        # API Backend (Django)
│   ├── manage.py                   # Script de contrôle Django
│   ├── backend/                    # Fichiers de configuration globale Django (settings, urls, wsgi)
│   └── api/                        # Application API principale
│       ├── urls.py                 # Routage des endpoints API
│       └── views.py                # Contrôleur d'inférence ML, métadonnées et prévisions
│
└── frontend/                       # Interface Utilisateur (React + Vite)
    ├── package.json                # Dépendances NPM du frontend
    ├── vite.config.js              # Configuration du serveur Vite
    ├── index.html                  # Point d'entrée HTML
    └── src/
        ├── main.jsx                # Point d'entrée React
        ├── App.jsx                 # Dashboard UI principal, logique des onglets, formulaires et téléchargement
        ├── App.css                 # Styles de l'application
        └── index.css               # Système de design global & styles (CSS moderne)
```

---

## ⚙️ Composants du Projet

### 1. Modèle d'Apprentissage Automatique (Machine Learning)
Le cœur de la prédiction repose sur un modèle de classification **XGBoost** entraîné via le script `train_model.py`.
- **Objectif** : Prédire si un patient a un risque élevé de réadmission.
- **Entrées exploitées** : Le service hospitalier, la date (servant à dériver le jour et la saison), la température extérieure, ainsi que des indicateurs administratifs (jour férié, grève).
- **Gestion des valeurs manquantes** : Un mécanisme de repli intelligent basé sur des statistiques médianes historiques (`group_medians.joblib`) assure la robustesse du modèle lorsque l'utilisateur omet des données secondaires.

### 2. Backend (Django)
Le backend expose des API REST sécurisées et sans état pour servir le modèle de prédiction.
- **`GET /api/metadata/`** : Renvoie les listes des choix disponibles pour les services, jours et saisons afin de synchroniser dynamiquement les formulaires.
- **`POST /api/predict/`** : Traite les données du formulaire, effectue l'inférence via le modèle XGBoost chargé en mémoire, calcule les prévisions de ressources requises (Médecins, Infirmiers, Équipements) et génère des recommandations d'action.

### 3. Frontend (React + Vite)
Un portail administratif moderne en CSS natif de style *glassmorphism* sombre et épuré.
- **Routage par Onglets** :
  - **Dashboard** : Donne un aperçu de l'activité globale et de l'occupation en temps réel par service.
  - **Prédictions** : Formulaire d'inférence en direct combiné à l'affichage des résultats (jauge de risque de réadmission, répartition exacte des lits, moniteurs et respirateurs, recommandations d'actions).
  - **Autres modules** : Emplacements réservés pour les futures fonctionnalités (*Personnel*, *Patients*, *Alertes*, *Audit Logs*, *Vue 3D*).
- **Générateur de Rapport** : Génère un rapport PDF/Impression professionnel au format A4 reprenant les paramètres, les prédictions et les recommandations cliniques.

---

## 🚀 Lancement Rapide en Local

### Prérequis
- Python 3.10+
- Node.js & NPM

### Étape 1 : Lancer le Serveur Backend (Django)
1. Ouvrez votre terminal dans le répertoire `backend/`.
2. Installez les dépendances requises :
   ```bash
   pip install django django-cors-headers joblib pandas numpy xgboost scikit-learn
   ```
3. Exécutez le serveur d'API :
   ```bash
   python manage.py runserver 8000
   ```

### Étape 2 : Lancer le Serveur Frontend (React)
1. Ouvrez un autre terminal dans le répertoire `frontend/`.
2. Installez les dépendances :
   ```bash
   npm install
   ```
3. Exécutez le serveur de développement :
   ```bash
   npm run dev
   ```
4. Ouvrez l'adresse de l'application (généralement `http://localhost:5173`) dans votre navigateur.
