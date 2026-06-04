from django.urls import path
from . import views

urlpatterns = [
    path('api/metadata/', views.get_metadata, name='metadata'),
    path('api/predict/', views.predict_readmission, name='predict'),
]
