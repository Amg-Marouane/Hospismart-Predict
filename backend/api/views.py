import os
import joblib
import pandas as pd
import numpy as np
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
import json
from datetime import datetime

# Paths to joblib files
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # c:/Users/marou/Desktop/Projets/test/backend
PARENT_DIR = os.path.dirname(BASE_DIR)  # c:/Users/marou/Desktop/Projets/test

MODEL_PATH = os.path.join(PARENT_DIR, 'best_xgb_classifier.joblib')
SCALER_PATH = os.path.join(PARENT_DIR, 'scaler.joblib')
ENCODERS_PATH = os.path.join(PARENT_DIR, 'label_encoders.joblib')
FALLBACK_PATH = os.path.join(PARENT_DIR, 'group_medians.joblib')

# Load the trained models
MODEL = joblib.load(MODEL_PATH)
SCALER = joblib.load(SCALER_PATH)
ENCODERS = joblib.load(ENCODERS_PATH)
FALLBACK = joblib.load(FALLBACK_PATH)

# Feature specifications
NUMERICAL_FEATURES = [
    'Nb_Patients', 'Capacité_Lits', 'Taux_Occupation_%', 'Délai_Attente_Min',
    'Personnel_Disponible', 'Score_Satisfaction', 'Recettes_€', 'Pct_0_17ans',
    'Pct_18_44ans', 'Pct_45_64ans', 'Pct_65_74ans', 'Pct_75ans_plus',
    'Température_°C', 'Humidité_%', 'Indice_AQI_Pollution', 'Facteur_Grippe',
    'Facteur_Chaleur', 'Facteur_Bronchiolite', 'Facteur_Gastro',
    'Facteur_Santé_Mentale', 'Facteur_Pollution', 'Facteur_Croissance',
    'Impact_Événement_%', 'Volume_Base_Service', 'Capacité_Budget_M€',
    'Num_Jour_Semaine', 'Mois', 'Année', 'Trimestre', 'Jour_Année', 'Semaine_Année'
]
BOOLEAN_FEATURES = ['Est_Weekend', 'Est_Férié', 'En_Grève']
CATEGORICAL_COLUMNS = ['Service', 'Jour_Semaine', 'Saison', 'Periode', 'Nom_Mois']
FEATURE_COLUMNS = NUMERICAL_FEATURES + BOOLEAN_FEATURES + [f"{col}_encoded" for col in CATEGORICAL_COLUMNS]

# Mapping for season and weekday
SAISON_MAPPING = {
    'Hiver': {'month': 1, 'month_name': 'Janvier', 'quarter': 1, 'day_of_year': 15},
    'Printemps': {'month': 4, 'month_name': 'Mai', 'quarter': 2, 'day_of_year': 120},
    'Eté': {'month': 7, 'month_name': 'Juillet', 'quarter': 3, 'day_of_year': 200},
    'Automne': {'month': 10, 'month_name': 'Octobre', 'quarter': 4, 'day_of_year': 290},
    'Été': {'month': 7, 'month_name': 'Juillet', 'quarter': 3, 'day_of_year': 200},
    'été': {'month': 7, 'month_name': 'Juillet', 'quarter': 3, 'day_of_year': 200},
}

DAY_WEEK_MAPPING = {
    'Dimanche': 0, 'Lundi': 1, 'Mardi': 2, 'Mercredi': 3, 'Jeudi': 4, 'Vendredi': 5, 'Samedi': 6
}

def get_metadata(request):
    """Expose categories and ranges to frontend."""
    return JsonResponse({
        'services': list(ENCODERS['Service'].classes_),
        'jours_semaine': list(ENCODERS['Jour_Semaine'].classes_),
        'saisons': list(ENCODERS['Saison'].classes_),
        'periodes': list(ENCODERS['Periode'].classes_),
        'nom_mois': list(ENCODERS['Nom_Mois'].classes_),
    })

@csrf_exempt
def predict_readmission(request):
    if request.method != 'POST':
        return JsonResponse({'error': 'POST request required'}, status=405)
    try:
        data = json.loads(request.body)
        # Basic inputs
        service = data.get('service', 'Neurologie')
        temperature = float(data.get('temperature', 10.0))
        est_ferie = bool(data.get('est_ferie', False))
        en_greve = bool(data.get('en_greve', False))
        periode = data.get('periode')
        date_str = data.get('date')
        # Default placeholders (will be overridden by date if provided)
        jour_semaine = data.get('jour_semaine', 'Jeudi')
        saison = data.get('saison', 'Hiver')
        # Derive from date when available
        vec_date = {}
        if date_str:
            try:
                dt = datetime.strptime(date_str, "%Y-%m-%d")
                # French weekday name
                DAY_WEEK_FR = ['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche']
                jour_semaine = DAY_WEEK_FR[dt.weekday()]
                month = dt.month
                if month in (12, 1, 2):
                    saison = 'Hiver'
                elif month in (3, 4, 5):
                    saison = 'Printemps'
                elif month in (6, 7, 8):
                    saison = 'Eté'
                else:
                    saison = 'Automne'
                day_of_year = dt.timetuple().tm_yday
                week_of_year = dt.isocalendar()[1]
                year = dt.year
                day_idx_original = (dt.weekday() + 1) % 7  # 0=Sunday for weekend detection
                vec_date = {
                    'Num_Jour_Semaine': day_idx_original,
                    'Est_Weekend': day_idx_original in [0, 6],
                    'Mois': month,
                    'Trimestre': (month - 1) // 3 + 1,
                    'Jour_Année': day_of_year,
                    'Semaine_Année': week_of_year,
                    'Année': year,
                }
            except Exception:
                vec_date = {}
        # Resolve season key for fallback (handle accent variations)
        resolved_saison = saison
        if resolved_saison not in ['Hiver', 'Printemps', 'Automne'] and 't' in resolved_saison.lower():
            resolved_saison = 'Été'
        # Get fallback row
        fallback_key = (service, resolved_saison)
        if fallback_key not in FALLBACK:
            # case‑insensitive match on service name
            matched = False
            for k in FALLBACK.keys():
                if k[0].lower() == service.lower():
                    fallback_key = k
                    matched = True
                    break
            if not matched:
                fallback_key = list(FALLBACK.keys())[0]
        fallback_row = FALLBACK[fallback_key]
        # Start vector with fallback numerical & boolean values
        vec = {col: fallback_row.get(col, 0) for col in NUMERICAL_FEATURES + BOOLEAN_FEATURES}
        # Override with explicit user inputs
        vec['Température_°C'] = temperature
        vec['Est_Férié'] = est_ferie
        vec['En_Grève'] = en_greve
        # Apply date‑derived values if any
        vec.update(vec_date)
        # Categorical encodings
        try:
            vec['Service_encoded'] = ENCODERS['Service'].transform([service])[0]
        except Exception:
            vec['Service_encoded'] = 0
        try:
            vec['Jour_Semaine_encoded'] = ENCODERS['Jour_Semaine'].transform([jour_semaine])[0]
        except Exception:
            vec['Jour_Semaine_encoded'] = 0
        try:
            vec['Saison_encoded'] = ENCODERS['Saison'].transform([resolved_saison])[0]
        except Exception:
            vec['Saison_encoded'] = 0
        try:
            vec['Periode_encoded'] = ENCODERS['Periode'].transform([periode])[0]
        except Exception:
            vec['Periode_encoded'] = 0
        # Month name for encoding
        saison_info = SAISON_MAPPING.get(resolved_saison, SAISON_MAPPING['Hiver'])
        nom_mois = saison_info['month_name']
        try:
            vec['Nom_Mois_encoded'] = ENCODERS['Nom_Mois'].transform([nom_mois])[0]
        except Exception:
            vec['Nom_Mois_encoded'] = 0
        # Build dataframe and scale
        df_in = pd.DataFrame([vec])[FEATURE_COLUMNS]
        df_in_scaled = df_in.copy()
        df_in_scaled[NUMERICAL_FEATURES] = SCALER.transform(df_in[NUMERICAL_FEATURES])
        # Predict
        prob = float(MODEL.predict_proba(df_in_scaled)[0][1])
        prediction_risk = int(prob > 0.5)
        # Recommendations
        recommendations = []
        if prediction_risk == 1:
            recommendations.append("Alerte: Risque élevé de réadmission. Planifier un suivi post‑hospitalisation rapproché.")
            recommendations.append("Conseil: Augmenter les effectifs soignants disponibles pour faire face au flux.")
        else:
            recommendations.append("Risque de réadmission faible. Protocole de sortie standard recommandé.")
        if vec['Nb_Patients'] > 60:
            recommendations.append("Flux élevé de patients prévu. Risque d'engorgement des urgences.")
        # Forecast (no grip factor now)
        patients_baseline = fallback_row.get('Nb_Patients', 50.0)
        temp_mult = 1.2 if temperature < 5 else (0.9 if temperature > 25 else 1.0)
        grip_mult = 1.0  # Facteur Grippe removed
        predicted_patients = int(patients_baseline * temp_mult * grip_mult)
        chambres = predicted_patients
        infirmiers = int(predicted_patients * 0.5 + 2)
        medecins = int(predicted_patients * 0.12 + 1)
        equipements = int(predicted_patients * 0.22 + 2)
        return JsonResponse({
            'success': True,
            'prediction': {
                'risk': 'Élevé' if prediction_risk == 1 else 'Faible',
                'risk_code': prediction_risk,
                'probability': prob,
            },
            'forecast': {
                'patients': predicted_patients,
                'chambres': chambres,
                'infirmiers': infirmiers,
                'medecins': medecins,
                'equipements': equipements,
            },
            'recommendations': recommendations,
        })
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)}, status=500)
