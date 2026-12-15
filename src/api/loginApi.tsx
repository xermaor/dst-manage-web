import { http } from "../utils/http";

export interface LoginRequest {
    username: string;
    password: string;
    [key: string]: unknown;
}

async function loginApi(user: LoginRequest) {
    const url = "/api/login"
    const response = await http.post(url, user)
    return response.data
}

async function getUserInfo() {
    const url = "/api/user"
    const response = await http.get(url)
    return response.data
}

export {
    loginApi, getUserInfo
}