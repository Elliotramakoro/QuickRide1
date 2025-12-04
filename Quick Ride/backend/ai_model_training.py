#!/usr/bin/env python3
"""
AI Model Training for Quick Ride
Objectives:
1. Predict surge pricing multipliers based on traffic, weather, time, and demand
2. Forecast driver earnings potential
3. Identify best times and zones for drivers to maximize earnings
4. Predict ride cancellation likelihood

Dataset: lesotho_rides.csv (10,000+ historical rides)
"""

import pandas as pd
import numpy as np
import json
import warnings
from datetime import datetime
from pathlib import Path

# ML Libraries
from sklearn.model_selection import train_test_split, cross_val_score
from sklearn.preprocessing import StandardScaler, LabelEncoder
from sklearn.ensemble import RandomForestRegressor, GradientBoostingRegressor, RandomForestClassifier
from sklearn.linear_model import LinearRegression, LogisticRegression
from sklearn.metrics import (
    mean_squared_error, r2_score, mean_absolute_error,
    accuracy_score, precision_score, recall_score, f1_score,
    confusion_matrix, classification_report
)
import joblib
import pickle

warnings.filterwarnings('ignore')

class QuickRideAITrainer:
    def __init__(self, csv_path):
        """Initialize trainer with dataset path"""
        self.csv_path = csv_path
        self.df = None
        self.models = {}
        self.scalers = {}
        self.label_encoders = {}
        self.metrics = {}
        
    def load_data(self):
        """Load and explore the dataset"""
        print("📊 Loading dataset...")
        self.df = pd.read_csv(self.csv_path)
        print(f"✅ Loaded {len(self.df)} rides")
        print(f"   Columns: {list(self.df.columns)}")
        print(f"\n📈 Dataset Overview:\n{self.df.head()}")
        print(f"\n📊 Dataset Info:\n{self.df.info()}")
        print(f"\n📈 Statistics:\n{self.df.describe()}")
        
    def preprocess_data(self):
        """Clean and prepare data for ML"""
        print("\n🔧 Preprocessing data...")
        
        # Handle missing values
        self.df = self.df.fillna({
            'cancellation_reason': 'none',
            'user_rating': self.df['user_rating'].mean(),
            'driver_rating': self.df['driver_rating'].mean()
        })
        
        # Convert timestamp to datetime
        self.df['timestamp'] = pd.to_datetime(self.df['timestamp'])
        
        # Feature engineering
        self.df['time_of_day'] = pd.cut(
            self.df['hour'],
            bins=[0, 6, 12, 18, 24],
            labels=['night', 'morning', 'afternoon', 'evening'],
            include_lowest=True
        )
        
        self.df['demand_level'] = pd.cut(
            self.df['surge_multiplier'],
            bins=[0.9, 1.0, 1.2, 1.5, 2.0],
            labels=['low', 'medium', 'high', 'extreme'],
            include_lowest=True
        )
        
        self.df['is_peak_hour'] = ((self.df['hour'] >= 7) & (self.df['hour'] <= 9)) | \
                                  ((self.df['hour'] >= 17) & (self.df['hour'] <= 20))
        
        self.df['is_weekend'] = self.df['day_of_week'].isin([5, 6])
        
        # Distance approximation (simple Euclidean)
        self.df['distance'] = np.sqrt(
            (self.df['dropoff_lat'] - self.df['pickup_lat'])**2 + 
            (self.df['dropoff_lng'] - self.df['pickup_lng'])**2
        ) * 111  # Convert to km (rough approximation)
        
        self.df['distance'] = self.df['distance'].clip(lower=0.1, upper=50)
        
        self.df['fare_per_km'] = self.df['fare'] / self.df['distance']
        self.df['fare_per_km'] = self.df['fare_per_km'].replace([np.inf, -np.inf], 0)
        
        # Ride completion metrics
        self.df['was_completed'] = self.df['completed'].astype(int)
        self.df['was_cancelled'] = (self.df['completed'] == 0).astype(int)
        
        # Quality metrics
        self.df['rating_avg'] = (self.df['user_rating'] + self.df['driver_rating']) / 2
        self.df['is_high_quality_ride'] = (self.df['rating_avg'] >= 4.5).astype(int)
        
        print("✅ Data preprocessing complete")
        print(f"   Created {self.df.shape[1]} features")
        
    def train_surge_prediction_model(self):
        """Train model to predict surge multipliers"""
        print("\n🚀 Training Surge Prediction Model...")
        
        # Features for surge prediction
        features = ['hour', 'day_of_week', 'is_peak_hour', 'traffic_level', 
                   'weather', 'ride_type_requested', 'distance']
        
        # Encode categorical variables
        X = self.df[features].copy()
        
        # Encode categorical columns
        categorical_cols = ['traffic_level', 'weather', 'ride_type_requested']
        for col in categorical_cols:
            le = LabelEncoder()
            X[col] = le.fit_transform(X[col])
            self.label_encoders[f'surge_{col}'] = le
        
        y = self.df['surge_multiplier']
        
        # Split data
        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.2, random_state=42
        )
        
        # Scale features
        scaler = StandardScaler()
        X_train_scaled = scaler.fit_transform(X_train)
        X_test_scaled = scaler.transform(X_test)
        self.scalers['surge'] = scaler
        
        # Train ensemble model
        models = {
            'rf': RandomForestRegressor(n_estimators=100, max_depth=15, random_state=42, n_jobs=-1),
            'gb': GradientBoostingRegressor(n_estimators=100, learning_rate=0.1, max_depth=5, random_state=42)
        }
        
        best_model = None
        best_r2 = -np.inf
        
        for name, model in models.items():
            model.fit(X_train_scaled, y_train)
            y_pred = model.predict(X_test_scaled)
            
            r2 = r2_score(y_test, y_pred)
            mae = mean_absolute_error(y_test, y_pred)
            rmse = np.sqrt(mean_squared_error(y_test, y_pred))
            cv_score = cross_val_score(model, X_train_scaled, y_train, cv=5).mean()
            
            print(f"  {name.upper()}:")
            print(f"    R² Score: {r2:.4f}")
            print(f"    MAE: {mae:.4f}")
            print(f"    RMSE: {rmse:.4f}")
            print(f"    CV Score: {cv_score:.4f}")
            
            if r2 > best_r2:
                best_r2 = r2
                best_model = model
        
        self.models['surge'] = best_model
        self.metrics['surge'] = {
            'r2_score': best_r2,
            'mae': mae,
            'rmse': rmse,
            'cv_score': cv_score,
            'features': features,
            'algorithm': 'Gradient Boosting' if isinstance(best_model, GradientBoostingRegressor) else 'Random Forest'
        }
        
        print(f"✅ Best Model: {self.metrics['surge']['algorithm']}")
        
    def train_earnings_forecast_model(self):
        """Train model to forecast driver earnings"""
        print("\n💰 Training Earnings Forecast Model...")
        
        # Create hourly aggregates
        self.df['hour_slot'] = self.df['timestamp'].dt.floor('H')
        hourly_stats = self.df.groupby(['hour_slot', 'hour', 'day_of_week']).agg({
            'fare': ['sum', 'mean', 'count'],
            'surge_multiplier': 'mean',
            'completed': 'sum',
            'traffic_level': lambda x: (x == 'high').sum()
        }).reset_index()
        
        hourly_stats.columns = ['hour_slot', 'hour', 'day_of_week', 'total_fare', 
                                'avg_fare', 'ride_count', 'avg_surge', 'completed_count', 'high_traffic_count']
        
        # Features
        features = ['hour', 'day_of_week', 'ride_count', 'avg_surge', 'high_traffic_count']
        X = hourly_stats[features].copy()
        y = hourly_stats['total_fare']
        
        # Split data
        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.2, random_state=42
        )
        
        # Scale
        scaler = StandardScaler()
        X_train_scaled = scaler.fit_transform(X_train)
        X_test_scaled = scaler.transform(X_test)
        self.scalers['earnings'] = scaler
        
        # Train model
        model = GradientBoostingRegressor(n_estimators=100, learning_rate=0.1, random_state=42)
        model.fit(X_train_scaled, y_train)
        
        y_pred = model.predict(X_test_scaled)
        
        r2 = r2_score(y_test, y_pred)
        mae = mean_absolute_error(y_test, y_pred)
        rmse = np.sqrt(mean_squared_error(y_test, y_pred))
        
        self.models['earnings'] = model
        self.metrics['earnings'] = {
            'r2_score': r2,
            'mae': mae,
            'rmse': rmse,
            'features': features,
            'algorithm': 'Gradient Boosting'
        }
        
        print(f"  R² Score: {r2:.4f}")
        print(f"  MAE: {mae:.4f}")
        print(f"  RMSE: {rmse:.4f}")
        print(f"✅ Earnings Forecast Model trained")
        
    def train_cancellation_prediction_model(self):
        """Train model to predict ride cancellations"""
        print("\n🚨 Training Cancellation Prediction Model...")
        
        features = ['hour', 'day_of_week', 'surge_multiplier', 'traffic_level', 
                   'weather', 'distance', 'fare', 'user_rating', 'driver_rating']
        
        X = self.df[features].copy()
        
        # Encode categoricals
        categorical_cols = ['traffic_level', 'weather']
        for col in categorical_cols:
            le = LabelEncoder()
            X[col] = le.fit_transform(X[col])
            self.label_encoders[f'cancellation_{col}'] = le
        
        y = self.df['was_cancelled']
        
        # Split
        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.2, random_state=42
        )
        
        # Scale
        scaler = StandardScaler()
        X_train_scaled = scaler.fit_transform(X_train)
        X_test_scaled = scaler.transform(X_test)
        self.scalers['cancellation'] = scaler
        
        # Train
        model = RandomForestClassifier(n_estimators=100, max_depth=15, random_state=42, n_jobs=-1)
        model.fit(X_train_scaled, y_train)
        
        y_pred = model.predict(X_test_scaled)
        
        accuracy = accuracy_score(y_test, y_pred)
        precision = precision_score(y_test, y_pred, zero_division=0)
        recall = recall_score(y_test, y_pred, zero_division=0)
        f1 = f1_score(y_test, y_pred, zero_division=0)
        
        self.models['cancellation'] = model
        self.metrics['cancellation'] = {
            'accuracy': accuracy,
            'precision': precision,
            'recall': recall,
            'f1_score': f1,
            'features': features,
            'algorithm': 'Random Forest'
        }
        
        print(f"  Accuracy: {accuracy:.4f}")
        print(f"  Precision: {precision:.4f}")
        print(f"  Recall: {recall:.4f}")
        print(f"  F1 Score: {f1:.4f}")
        print(f"✅ Cancellation Prediction Model trained")
        
    def train_best_time_model(self):
        """Identify best times and zones for drivers"""
        print("\n⏰ Training Best Time Analysis Model...")
        
        # Aggregate by hour
        hourly_analysis = self.df.groupby(['hour', 'day_of_week']).agg({
            'fare': 'mean',
            'completed': ['sum', 'count'],
            'surge_multiplier': 'mean',
            'distance': 'mean'
        }).reset_index()
        
        hourly_analysis.columns = ['hour', 'day_of_week', 'avg_fare', 'completed_rides',
                                   'total_rides', 'avg_surge', 'avg_distance']
        
        hourly_analysis['completion_rate'] = (
            hourly_analysis['completed_rides'] / hourly_analysis['total_rides']
        ).fillna(0)
        
        hourly_analysis['earning_potential'] = (
            hourly_analysis['avg_fare'] * hourly_analysis['completion_rate']
        )
        
        self.metrics['best_times'] = {
            'peak_hours': hourly_analysis.nlargest(5, 'earning_potential')[['hour', 'earning_potential']].to_dict('records'),
            'best_days': self.df.groupby('day_of_week')['fare'].mean().nlargest(3).to_dict(),
            'avg_hourly_earnings': hourly_analysis['earning_potential'].mean(),
            'completion_rate_avg': hourly_analysis['completion_rate'].mean()
        }
        
        print(f"  Peak Hours: {[h['hour'] for h in self.metrics['best_times']['peak_hours']]}")
        print(f"  Avg Completion Rate: {hourly_analysis['completion_rate'].mean():.2%}")
        print(f"✅ Best Time Analysis complete")
        
    def save_models(self):
        """Save trained models and metadata"""
        print("\n💾 Saving models...")
        
        models_dir = Path(__file__).parent / 'ai_models'
        models_dir.mkdir(exist_ok=True)
        
        # Save models
        for name, model in self.models.items():
            joblib.dump(model, models_dir / f'{name}_model.pkl')
        
        # Save scalers
        for name, scaler in self.scalers.items():
            joblib.dump(scaler, models_dir / f'{name}_scaler.pkl')
        
        # Save label encoders
        for name, le in self.label_encoders.items():
            joblib.dump(le, models_dir / f'{name}_encoder.pkl')
        
        # Save metrics and config
        with open(models_dir / 'metrics.json', 'w') as f:
            # Convert numpy types to native Python types for JSON serialization
            metrics_serializable = self._make_serializable(self.metrics)
            json.dump(metrics_serializable, f, indent=2)
        
        print(f"✅ Models saved to {models_dir}")
        
    def _make_serializable(self, obj):
        """Convert numpy types to native Python types"""
        if isinstance(obj, np.ndarray):
            return obj.tolist()
        elif isinstance(obj, np.generic):
            return obj.item()
        elif isinstance(obj, dict):
            return {k: self._make_serializable(v) for k, v in obj.items()}
        elif isinstance(obj, list):
            return [self._make_serializable(item) for item in obj]
        return obj
        
    def generate_report(self):
        """Generate comprehensive metrics report"""
        print("\n" + "="*70)
        print("🎯 AI MODEL ACCURACY & PERFORMANCE REPORT".center(70))
        print("="*70)
        
        print("\n📊 SURGE PREDICTION MODEL")
        print("-" * 70)
        surge = self.metrics.get('surge', {})
        print(f"Algorithm: {surge.get('algorithm', 'N/A')}")
        print(f"R² Score: {surge.get('r2_score', 0):.4f} (higher is better, max=1.0)")
        print(f"MAE: {surge.get('mae', 0):.4f} (mean absolute error)")
        print(f"RMSE: {surge.get('rmse', 0):.4f} (root mean squared error)")
        print(f"Cross-Validation Score: {surge.get('cv_score', 0):.4f}")
        print(f"Saturation Level: {'GOOD' if surge.get('r2_score', 0) > 0.7 else 'MODERATE'}")
        
        print("\n💰 EARNINGS FORECAST MODEL")
        print("-" * 70)
        earnings = self.metrics.get('earnings', {})
        print(f"Algorithm: {earnings.get('algorithm', 'N/A')}")
        print(f"R² Score: {earnings.get('r2_score', 0):.4f}")
        print(f"MAE: {earnings.get('mae', 0):.4f}")
        print(f"RMSE: {earnings.get('rmse', 0):.4f}")
        print(f"Saturation Level: {'GOOD' if earnings.get('r2_score', 0) > 0.7 else 'MODERATE'}")
        
        print("\n🚨 CANCELLATION PREDICTION MODEL")
        print("-" * 70)
        cancel = self.metrics.get('cancellation', {})
        print(f"Algorithm: {cancel.get('algorithm', 'N/A')}")
        print(f"Accuracy: {cancel.get('accuracy', 0):.4f} (correct predictions)")
        print(f"Precision: {cancel.get('precision', 0):.4f} (positive predictive value)")
        print(f"Recall: {cancel.get('recall', 0):.4f} (true positive rate)")
        print(f"F1 Score: {cancel.get('f1_score', 0):.4f} (harmonic mean)")
        print(f"Saturation Level: {'GOOD' if cancel.get('accuracy', 0) > 0.75 else 'MODERATE'}")
        
        print("\n⏰ BEST TIME ANALYSIS")
        print("-" * 70)
        best_times = self.metrics.get('best_times', {})
        if best_times.get('peak_hours'):
            print("Peak Hours for Earnings:")
            for item in best_times['peak_hours'][:3]:
                print(f"  • Hour {item['hour']}: M{item['earning_potential']:.2f} potential")
        print(f"Average Completion Rate: {best_times.get('completion_rate_avg', 0):.2%}")
        
        print("\n" + "="*70)
        print("✅ ALL MODELS TRAINED SUCCESSFULLY".center(70))
        print("="*70)
        
    def run_full_training(self):
        """Execute full training pipeline"""
        print("\n🚀 STARTING AI MODEL TRAINING PIPELINE")
        print("="*70)
        
        self.load_data()
        self.preprocess_data()
        self.train_surge_prediction_model()
        self.train_earnings_forecast_model()
        self.train_cancellation_prediction_model()
        self.train_best_time_model()
        self.save_models()
        self.generate_report()
        
        print("\n✨ Training pipeline complete!")
        return self.metrics


if __name__ == '__main__':
    csv_file = Path(__file__).parent / 'lesotho_rides.csv'
    
    if not csv_file.exists():
        print(f"❌ Dataset not found at {csv_file}")
        exit(1)
    
    trainer = QuickRideAITrainer(str(csv_file))
    metrics = trainer.run_full_training()
