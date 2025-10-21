<?php
/*
 * api.php
 * "Backend" simple para el sistema de pedidos.
 * Lee y escribe datos en archivos TXT (formato JSON).
 */

// Define los nombres de tus "bases de datos" en TXT
define('USERS_DB', 'users.txt');
define('CLIENTS_DB', 'clients.txt');
define('ORDERS_DB', 'orders.txt');
define('AUDIT_DB', 'audit.txt');

// Configura la respuesta como JSON
header('Content-Type: application/json');

/*
 * Función para leer una base de datos TXT.
 * Si el archivo no existe o está vacío, devuelve un array vacío.
 */
function loadDB($file) {
    if (!file_exists($file) || filesize($file) == 0) {
        // Si el archivo está vacío o no existe, retorna un array vacío.
        // Excepto para users.txt, que necesita el admin por defecto.
        if ($file === USERS_DB) {
            return [['name' => 'Admin', 'email' => 'admin', 'password' => '123456']];
        }
        return [];
    }
    $data = file_get_contents($file);
    return json_decode($data);
}

/*
 * Función para guardar datos en una base de datos TXT.
 * Usa JSON_PRETTY_PRINT para que los archivos sean legibles.
 */
function saveDB($file, $data) {
    $jsonData = json_encode($data, JSON_PRETTY_PRINT);
    file_put_contents($file, $jsonData);
}

// --- Enrutador de Acciones ---
// Revisa qué acción pidió el JavaScript
$action = $_POST['action'] ?? '';

switch ($action) {

    // Acción para cargar TODOS los datos al iniciar la app
    case 'loadAllData':
        echo json_encode([
            'users' => loadDB(USERS_DB),
            'clients' => loadDB(CLIENTS_DB),
            'orders' => loadDB(ORDERS_DB),
            'auditLog' => loadDB(AUDIT_DB)
        ]);
        break;

    // Acción para guardar TODOS los datos
    case 'saveAllData':
        // Recibe el string JSON enviado desde JavaScript
        $dataPayload = $_POST['data'] ?? null;
        
        if ($dataPayload) {
            $data = json_decode($dataPayload);
            
            // Guarda cada "tabla" en su archivo correspondiente
            saveDB(USERS_DB, $data->users);
            saveDB(CLIENTS_DB, $data->clients);
            saveDB(ORDERS_DB, $data->orders);
            saveDB(AUDIT_DB, $data->auditLog);
            
            echo json_encode(['success' => true, 'message' => 'Datos guardados en el servidor.']);
        } else {
            echo json_encode(['success' => false, 'message' => 'No se recibieron datos.']);
        }
        break;

    default:
        echo json_encode(['success' => false, 'message' => 'Acción no válida.']);
        break;
}
?>