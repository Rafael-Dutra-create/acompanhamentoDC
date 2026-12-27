import {defineConfig} from "@playwright/test";

export default defineConfig({
    testDir: ".",
    globalSetup: "./abrir-cadastro.ts",
    // Fechar o cadastro vale para o sistema inteiro: esses testes esperam os outros acabarem.
    projects: [
        {name: "telas", testIgnore: "fechado.spec.ts"},
        {name: "fechado", testMatch: "fechado.spec.ts", dependencies: ["telas"], fullyParallel: false},
    ],
    outputDir: "resultado/falhas",
    fullyParallel: true,
    forbidOnly: true,
    // Um teste que só passa na segunda vez esconde um defeito.
    retries: 0,
    workers: 4,
    timeout: 60_000,
    expect: {timeout: 15_000},
    reporter: [["list"], ["html", {outputFolder: "resultado/relatorio", open: "never"}], ["json", {outputFile: "resultado/telas.json"}]],
    use: {
        baseURL: "http://localhost:8081",
        browserName: "chromium",
        viewport: {width: 412, height: 900},
        locale: "pt-BR",
        timezoneId: "America/Sao_Paulo",
        permissions: ["microphone", "clipboard-read", "clipboard-write"],
        launchOptions: {args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required"]},
        screenshot: "only-on-failure",
        trace: "retain-on-failure",
        actionTimeout: 15_000,
    },
    webServer: {command: "npx expo serve --port 8081", cwd: "..", url: "http://localhost:8081/login", timeout: 60_000},
});
