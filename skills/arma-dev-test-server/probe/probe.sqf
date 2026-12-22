private _classes = "getNumber (_x >> 'scope') isEqualTo 2 && {configName _x isKindOf 'Car'}" configClasses (configFile >> "CfgVehicles");
{
    diag_log text format ["[PROBE] %1", configName _x];
} forEach _classes;
[worldName, count _classes]
