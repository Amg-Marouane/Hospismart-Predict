import os
import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder, StandardScaler
import xgboost as xgb
import joblib

def main():
    print("Loading dataset...")
    csv_path = 'CHU_Paris_Centre_dataset.csv'
    if not os.path.exists(csv_path):
        # Fallback if in subdirectory
        csv_path = os.path.join('CHU_Paris_Centre_dataset.csv', 'CHU_Paris_Centre_dataset.csv')
        
    df = pd.read_csv(csv_path)
    df['Date'] = pd.to_datetime(df['Date'])
    
    # 1. Target Creation
    readmission_threshold = df['Taux_Réadmission_%'].median()
    print(f"Median Readmission Rate: {readmission_threshold:.2f}%")
    df['Is_High_Readmission'] = (df['Taux_Réadmission_%'] > readmission_threshold).astype(int)
    
    # 2. Categorical Encoders
    categorical_columns = ['Service', 'Jour_Semaine', 'Saison', 'Periode', 'Nom_Mois']
    label_encoders = {}
    for col in categorical_columns:
        le = LabelEncoder()
        df[f'{col}_encoded'] = le.fit_transform(df[col])
        label_encoders[col] = le
        print(f"Encoded column {col}: {list(le.classes_)}")
        
    # 3. Features
    numerical_features = [
        'Nb_Patients', 'Capacité_Lits', 'Taux_Occupation_%', 'Délai_Attente_Min',
        'Personnel_Disponible', 'Score_Satisfaction', 'Recettes_€', 'Pct_0_17ans',
        'Pct_18_44ans', 'Pct_45_64ans', 'Pct_65_74ans', 'Pct_75ans_plus',
        'Température_°C', 'Humidité_%', 'Indice_AQI_Pollution', 'Facteur_Grippe',
        'Facteur_Chaleur', 'Facteur_Bronchiolite', 'Facteur_Gastro',
        'Facteur_Santé_Mentale', 'Facteur_Pollution', 'Facteur_Croissance',
        'Impact_Événement_%', 'Volume_Base_Service', 'Capacité_Budget_M€',
        'Num_Jour_Semaine', 'Mois', 'Année', 'Trimestre', 'Jour_Année', 'Semaine_Année'
    ]
    boolean_features = ['Est_Weekend', 'Est_Férié', 'En_Grève']
    encoded_categorical_features = [f'{col}_encoded' for col in categorical_columns]
    feature_columns = numerical_features + boolean_features + encoded_categorical_features
    
    # 4. Extract medians/averages grouped by Service and Saison for missing features replacement
    # We will use this in Django to fill out the remaining features
    print("Computing grouping medians for fallback values...")
    # Group by Service and Saison and calculate median of numeric features
    group_medians = df.groupby(['Service', 'Saison'])[numerical_features + boolean_features].median().to_dict(orient='index')
    
    # Prepare X and y
    X = df[feature_columns]
    y = df['Is_High_Readmission']
    
    # Train / Test split
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)
    
    # Scaler fitting
    print("Fitting Scaler...")
    scaler = StandardScaler()
    X_train_scaled = X_train.copy()
    X_train_scaled[numerical_features] = scaler.fit_transform(X_train[numerical_features])
    
    # Model Training
    print("Training XGBoost Classifier...")
    # We use small hyperparameters for faster execution and saving memory
    model = xgb.XGBClassifier(
        n_estimators=100,
        learning_rate=0.1,
        max_depth=5,
        random_state=42,
        eval_metric='logloss',
        use_label_encoder=False
    )
    model.fit(X_train_scaled, y_train)
    
    # Save elements
    print("Saving model, scaler, encoders, and fallbacks...")
    joblib.dump(model, 'best_xgb_classifier.joblib')
    joblib.dump(scaler, 'scaler.joblib')
    joblib.dump(label_encoders, 'label_encoders.joblib')
    joblib.dump(group_medians, 'group_medians.joblib')
    
    print("Done! All assets generated successfully.")

if __name__ == '__main__':
    main()
