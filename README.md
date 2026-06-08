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

## Estructura

```
.
├── app/
│   ├── index.js          # Aplicación Node.js
│   ├── package.json
│   └── Dockerfile
├── openshift/
│   ├── imagestream.yaml
│   ├── buildconfig.yaml
│   ├── deployment.yaml   # 3 réplicas con downward API
│   ├── service.yaml
│   └── route.yaml
└── ansible/
    ├── deploy.yml        # Playbook de despliegue
    ├── undeploy.yml      # Playbook de limpieza
    └── requirements.yml  # Colecciones necesarias
```

## Despliegue con Ansible

### Pre-requisitos

```bash
# Instalar la librería Python kubernetes (requerida por los módulos de Ansible)
pip3 install kubernetes --user
# O en Fedora/RHEL con dnf:
# sudo dnf install python3-kubernetes

# Instalar colecciones de Ansible
ansible-galaxy collection install -r ansible/requirements.yml

# Iniciar sesión en OpenShift
oc login --token=<token> --server=<api-url>
```

### Desplegar

```bash
ansible-playbook ansible/deploy.yml
# Cambiar namespace (opcional):
ansible-playbook ansible/deploy.yml -e namespace=mi-namespace
```

### Eliminar

```bash
ansible-playbook ansible/undeploy.yml
```

## Probar el balanceo

```bash
ROUTE=$(oc get route balanceador-demo -n balanceador-demo -o jsonpath='{.spec.host}')

for i in $(seq 1 9); do
  curl -s https://$ROUTE/info | python3 -m json.tool
  echo "---"
done
```

Verás que las respuestas alternan entre los diferentes pods y nodos del clúster.
