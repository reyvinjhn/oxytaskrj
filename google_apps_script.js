function doGet(e) {
    var action = e.parameter.action;

    if (action === 'getIndex') {
        var key = e.parameter.key || 'podcastLinkIndex';
        var index = PropertiesService.getScriptProperties().getProperty(key);
        return ContentService.createTextOutput(JSON.stringify({ index: index ? parseInt(index) : 0 }))
            .setMimeType(ContentService.MimeType.JSON);
    } else if (action === 'getState') {
        var stateStr = PropertiesService.getScriptProperties().getProperty('checklistCompletedState');
        return ContentService.createTextOutput(JSON.stringify({ state: stateStr ? JSON.parse(stateStr) : null }))
            .setMimeType(ContentService.MimeType.JSON);
    }
}

function doPost(e) {
    var data = JSON.parse(e.postData.contents);
    if (data.action === 'setIndex') {
        var key = data.key || 'podcastLinkIndex';
        PropertiesService.getScriptProperties().setProperty(key, data.index.toString());
        return ContentService.createTextOutput(JSON.stringify({ success: true }))
            .setMimeType(ContentService.MimeType.JSON);
    } else if (data.action === 'setState') {
        PropertiesService.getScriptProperties().setProperty('checklistCompletedState', JSON.stringify(data.state));
        return ContentService.createTextOutput(JSON.stringify({ success: true }))
            .setMimeType(ContentService.MimeType.JSON);
    }
}

// Function to handle CORS
function doOptions(e) {
    var headers = {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Max-Age": "86400"
    };
    return ContentService.createTextOutput("")
        .setMimeType(ContentService.MimeType.JSON)
        .setHeaders(headers);
}
