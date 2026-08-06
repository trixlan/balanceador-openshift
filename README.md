# Balanceador Demo - OpenShift

Aplicación Node.js para demostrar el balanceo de carga en OpenShift. Cada réplica responde con el nombre del pod y el nodo donde está corriendo, evidenciando que el Service distribuye el tráfico entre todos los pods.

## Endpoint

```
GET /info
```

Respuesta de ejemplo:

```json
{
  "pod": "balanceador-demo-7d6f9b-xk2p4",
  "node": "worker-1.cluster.example.com",
  "message": "Soy el pod \"balanceador-demo-7d6f9b-xk2p4\" corriendo en el nodo \"worker-1.cluster.example.com\""
}
```

## Interfaz web

La raíz de la aplicación (`/`) sirve una página que consulta `/info` y muestra en vivo qué pod y nodo respondieron. Incluye:

- Consulta manual (botón "Consultar ahora") y auto-refresh configurable (1s / 2s / 5s).
- Historial de las últimas 25 peticiones con el pod y nodo de cada una.
- Distribución acumulada de respuestas por pod, para ver visualmente cómo reparte el tráfico el Service.

No requiere configuración adicional: al abrir la URL de la Route en el navegador ya se ve el dashboard.

## Estructura

```
.
├── app/
│   ├── index.js          # Aplicación Node.js
│   ├── public/
│   │   └── index.html    # Dashboard web (qué pod está respondiendo)
│   ├── package.json
│   └── Dockerfile
├── openshift/
│   ├── imagestream.yaml
│   ├── buildconfig.yaml
│   ├── deployment.yaml   # 3 réplicas con downward API
│   ├── service.yaml
│   └── route.yaml
└── ansible/
    ├── deploy.yml        # Playbook de despliegue (fast track)
    ├── undeploy.yml      # Playbook de limpieza
    └── requirements.yml  # Colecciones necesarias
```

## Despliegue

Hay dos formas de desplegar: paso a paso con `oc` (para entender o personalizar cada recurso) o con Ansible como fast track (un solo comando).

### Pre-requisitos comunes

```bash
# Iniciar sesión en OpenShift
oc login --token=<token> --server=<api-url>

# Si el cluster usa certificado autofirmado (típico en labs/entrenamiento):
oc login --insecure-skip-tls-verify=true --token=<token> --server=<api-url>
```

> **Nota sobre certificados autofirmados:** si al ejecutar el playbook de Ansible ves un error `SSLCertVerificationError: self-signed certificate in certificate chain`, es porque los módulos `kubernetes.core.k8s` validan el certificado del API server por defecto. El playbook ya trae la variable `k8s_validate_certs: false`, pensada para este tipo de clusters de práctica. Si tu cluster tiene un certificado válido (CA de confianza), puedes forzar la validación con `-e k8s_validate_certs=true`.

### Opción A: Paso a paso (manual con oc)

```bash
# 1. Crear el proyecto/namespace
oc new-project balanceador-demo
# Si ya existe, solo cambia a él:
# oc project balanceador-demo

# 2. Crear el ImageStream
oc apply -f openshift/imagestream.yaml

# 3. Crear el BuildConfig (build binario tipo Docker)
oc apply -f openshift/buildconfig.yaml

# 4. Construir la imagen enviando el código local y esperar a que termine
oc start-build balanceador-demo --from-dir=app/ --wait

# 5. Crear Deployment, Service y Route
oc apply -f openshift/deployment.yaml
oc apply -f openshift/service.yaml
oc apply -f openshift/route.yaml

# 6. Esperar a que el Deployment esté disponible
oc rollout status deployment/balanceador-demo

# 7. Obtener la URL de la aplicación
oc get route balanceador-demo -o jsonpath='{.spec.host}'
```

Para eliminar todo lo creado manualmente:

```bash
oc delete -f openshift/route.yaml
oc delete -f openshift/service.yaml
oc delete -f openshift/deployment.yaml
oc delete -f openshift/buildconfig.yaml
oc delete -f openshift/imagestream.yaml
# Opcional: eliminar el proyecto completo
oc delete project balanceador-demo
```

### Opción B: Fast track con Ansible

```bash
# Instalar la librería Python kubernetes (requerida por los módulos de Ansible)
pip3 install kubernetes --user
# O en Fedora/RHEL con dnf:
# sudo dnf install python3-kubernetes

# Instalar colecciones de Ansible
ansible-galaxy collection install -r ansible/requirements.yml
```

Desplegar (equivale a todos los pasos de la Opción A en un solo comando):

```bash
ansible-playbook ansible/deploy.yml
# Cambiar namespace (opcional):
ansible-playbook ansible/deploy.yml -e namespace=mi-namespace
```

Eliminar:

```bash
ansible-playbook ansible/undeploy.yml
```

## Probar el balanceo

Lo más simple es abrir la Route en el navegador y usar el dashboard (ver [Interfaz web](#interfaz-web)) con auto-refresh activado. También se puede hacer por línea de comandos:

```bash
ROUTE=$(oc get route balanceador-demo -n balanceador-demo -o jsonpath='{.spec.host}')

for i in $(seq 1 9); do
  curl -s https://$ROUTE/info | python3 -m json.tool
  echo "---"
done
```

Verás que las respuestas alternan entre los diferentes pods y nodos del clúster.

> **¿Siempre responde el mismo pod?** El Route trae las anotaciones `haproxy.router.openshift.io/balance: roundrobin` y `haproxy.router.openshift.io/disable_cookies: "true"` para forzar reparto round robin real (sin ellas, el router puede usar `source`, que fija cada cliente a un mismo pod por IP). Si ya tenías el Route creado antes de este cambio, aplica de nuevo `oc apply -f openshift/route.yaml -n balanceador-demo` (no hace falta reconstruir la imagen, es solo metadata del Route).
