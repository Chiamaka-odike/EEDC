from flask import Flask, request, jsonify
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy.sql import (func, desc)
from flask_bcrypt import Bcrypt
from flask_cors import CORS
from flask_jwt_extended import (
    JWTManager, create_access_token, create_refresh_token,
    jwt_required, get_jwt_identity
)
from datetime import timedelta
import pickle
import numpy as np
import pandas as pd
import os

app = Flask(__name__)

app.config['SQLALCHEMY_DATABASE_URI'] = os.getenv(
    "DATABASE_URL", "sqlite:///app.db"
)
app.config['JWT_SECRET_KEY'] = os.getenv("JWT_SECRET_KEY", "dev-secret")
app.config['JWT_ACCESS_TOKEN_EXPIRES'] = timedelta(minutes=30)

with open("outage_ml_bundle.pkl", "rb") as f:
    bundle = pickle.load(f)

lr_model = bundle["classifier_model"]
rf_regressor = bundle["duration_model"]
scaler_class = bundle["scaler_class"]
scaler_reg = bundle["scaler_reg"]

db = SQLAlchemy(app)
bcrypt = Bcrypt(app)
JWTManager(app)
CORS(app)

CORS(app, resources={r"/*": {"origins": "http://localhost:5501"}})

class SerializerMixin:
    def to_dict(self):
        data = {}
        for column in self.__table__.columns:
            key = column.name
            value = getattr(self, key)
            if key != 'password_hash':
                data[key] = value
        return data

class User(db.Model, SerializerMixin):
    __tablename__ = 'users'
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(200), unique=True, nullable=False)
    username = db.Column(db.String(500), nullable=False)
    password_hash = db.Column(db.String(300), nullable=False)

    prediction_histories = db.relationship("PredictionHistory", back_populates="user", cascade="all, delete-orphan")

class PredictionHistory(db.Model, SerializerMixin):
    __tablename__ = 'prediction_histories'
    id = db.Column(db.Integer, primary_key=True)
    location = db.Column(db.String(200), nullable=False)
    rainfall_amount = db.Column(db.Numeric(10, 2), nullable=False)
    infrastructure_type = db.Column(db.String(200), nullable=False)
    rainfall_duration = db.Column(db.Integer, nullable=False)
    weather_condition = db.Column(db.String(200), nullable=False)
    maintenance_status = db.Column(db.String(200), nullable=False)
    day = db.Column(db.Integer, nullable=False)
    month = db.Column(db.Integer, nullable=False)
    year = db.Column(db.Integer, nullable=False)
    response_time = db.Column(db.Integer, nullable=False)
    outage = db.Column(db.Integer, nullable=False)
    outage_duration = db.Column(db.Numeric(10, 2), nullable=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id',ondelete="CASCADE"), nullable=False)
    user = db.relationship("User", back_populates="prediction_histories")
    created_at = db.Column(
        db.DateTime,
        default=func.now() # Sets the time when the record is first inserted
    )

with app.app_context():
    db.create_all()
    

@app.get("/")
def home():
    return jsonify(message="Welcome to the server of EEDC"), 200

@app.post("/register")
def register():
    data = request.get_json()
    email = data.get("email")
    username = data.get("username")
    password = data.get("password")

    if User.query.filter_by(email=email).first():
        return jsonify(message="User with this email already exists"), 409

    password_hash = bcrypt.generate_password_hash(password).decode('utf-8')

    new_user = User(email=email, username=username, password_hash=password_hash)
    db.session.add(new_user)
    db.session.commit()
    

    return jsonify(message="User registered successfully"), 201

@app.post("/login")
def login():
    data = request.get_json()
    email = data.get("email")
    password = data.get("password")

    if not email or not password:
        return jsonify(message="Email and password are required"), 400

    user = User.query.filter_by(email=email).first()
    if not user:
        return jsonify(message="Account does not exist"), 401

    if not bcrypt.check_password_hash(user.password_hash, password):
        return jsonify(message="Invalid email or password"), 401

    access_token = create_access_token(identity=str(user.id))
    refresh_token = create_refresh_token(identity=str(user.id))

    return jsonify(access_token=access_token, refresh_token=refresh_token, user=user.to_dict()), 200

@app.route('/recent_predictions', methods=['GET'])
@jwt_required()
def recent_predictions():
    userid = get_jwt_identity()
    histories = PredictionHistory.query.filter_by(user_id=userid).order_by(
        desc(PredictionHistory.created_at)
    ).all()
    histories_dict = [history.to_dict() for history in histories]
    return jsonify(histories=histories_dict), 200

@app.route('/predict_outage', methods=['POST'])
@jwt_required()
def predict_outage():
    try:
        data = request.json  # Frontend sends JSON
        userid = get_jwt_identity()
        # STEP 1: Build DataFrame for classification
        df_class = pd.DataFrame({
            'Location': [data['location']],
            'WeatherCondition': [data['weatherCondition']],
            'ResponseTime(mins)': [data['responseTimeMins']],
            'InfrastructureType': [data['infrastructureType']],
            'MaintenanceStatus': [data['maintenanceStatus']],
            'Rainfall(mm)': [data['rainfallMm']],
            'RainfallDuration(hr)': [data['rainfallDurationHr']],
            'Day': [data['day']],
            'Month': [data['month']],
            'Year': [data['year']]
        })
        
        # Scale features
        X_class_scaled = scaler_class.transform(df_class)
        
        # Predict outage occurrence
        outage_pred = lr_model.predict(X_class_scaled)[0]
        outage_prob = lr_model.predict_proba(X_class_scaled)[0][1]

        result = {
            "outagePredicted": int(outage_pred),
            "outageProbability": round(float(outage_prob), 4)  # 0-1 float
        }

        # STEP 2: Predict duration only if outage predicted
        duration_pred = None
        if outage_pred == 1:
            df_reg = pd.DataFrame({
                'Location': [data['location']],
                'WeatherCondition': [data['weatherCondition']],
                'OutageOccured': [outage_pred],
                'ResponseTime(mins)': [data['responseTimeMins']],
                'InfrastructureType': [data['infrastructureType']],
                'MaintenanceStatus': [data['maintenanceStatus']],
                'Rainfall(mm)': [data['rainfallMm']],
                'RainfallDuration(hr)': [data['rainfallDurationHr']],
                'Day': [data['day']],
                'Month': [data['month']],
                'Year': [data['year']]
            })

            X_reg_scaled = scaler_reg.transform(df_reg)
            duration_pred = rf_regressor.predict(X_reg_scaled)[0]
            
            result["predictedDurationMins"] = round(float(duration_pred), 2)
            result["predictedDurationHours"] = round(float(duration_pred)/60, 2)

        new_history = PredictionHistory(
            location=data['location'],
            rainfall_amount=data['rainfallMm'],
            infrastructure_type=data['infrastructureType'],
            rainfall_duration=data['rainfallDurationHr'],
            weather_condition=data['weatherCondition'],
            maintenance_status=data['maintenanceStatus'],
            day=data['day'],
            month=data['month'],
            year=data['year'],
            response_time=data['responseTimeMins'],
            outage=int(outage_pred),
            outage_duration=round(float(duration_pred), 2) if outage_pred == 1 else None,
            user_id=userid
        )
        db.session.add(new_history)
        db.session.commit()
        return jsonify(result)

    except Exception as e:
        return jsonify({"error": str(e)}), 400


if __name__ == "__main__":
    app.run(debug=True)