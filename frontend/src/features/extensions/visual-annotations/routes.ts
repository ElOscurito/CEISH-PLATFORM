export const endpoint = (id: string) => "/api/ext/visual-annotations/" + id;
export const reportUrl = (id: string) => endpoint(id) + "/report";
